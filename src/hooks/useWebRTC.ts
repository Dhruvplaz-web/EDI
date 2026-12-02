import { useEffect, useRef, useState, useCallback } from 'react';
import { db } from '@/lib/firebase/client';
import { collection, doc, setDoc, onSnapshot, updateDoc, addDoc } from 'firebase/firestore';

const defaultIceServersConfig: RTCConfiguration = {
  iceServers: [
    { urls: ['stun:stun1.l.google.com:19302', 'stun:stun2.l.google.com:19302'] }
  ],
  iceCandidatePoolSize: 10,
};

export interface WebRTCSignalingMeta {
  orgId?: string;
  clinicianId?: string;
  patientId?: string;
}

export function useWebRTC(
  callId: string | undefined,
  role: 'clinician' | 'patient',
  signalingMeta?: WebRTCSignalingMeta
) {
  const [localStream, setLocalStream] = useState<MediaStream | null>(null);
  const [remoteStream, setRemoteStream] = useState<MediaStream | null>(null);
  const [connectionState, setConnectionState] = useState<RTCPeerConnectionState>('new');
  const [isMuted, setIsMuted] = useState(false);
  const [isVideoOff, setIsVideoOff] = useState(false);

  const pc = useRef<RTCPeerConnection | null>(null);
  const localStreamRef = useRef<MediaStream | null>(null);
  const pendingCandidatesRef = useRef<RTCIceCandidateInit[]>([]);
  const isMutedRef = useRef(false);
  const isVideoOffRef = useRef(false);

  const orgId = signalingMeta?.orgId;
  const clinicianId = signalingMeta?.clinicianId;
  const patientId = signalingMeta?.patientId;

  useEffect(() => {
    if (!callId) return;

    let isUnmounted = false;
    let unsubCallDoc: (() => void) | undefined;
    let unsubCandidates: (() => void) | undefined;

    const flushPendingCandidates = async () => {
      const peer = pc.current;
      if (!peer || !peer.remoteDescription) return;
      while (pendingCandidatesRef.current.length > 0) {
        const candidateInit = pendingCandidatesRef.current.shift();
        if (candidateInit) {
          try {
            await peer.addIceCandidate(new RTCIceCandidate(candidateInit));
          } catch (err) {
            console.warn('[WebRTC] Queued ICE candidate flush warning:', err);
          }
        }
      }
    };

    const enqueueOrAddCandidate = async (candidateData: RTCIceCandidateInit) => {
      const peer = pc.current;
      if (!peer) return;
      if (peer.remoteDescription && peer.remoteDescription.type) {
        try {
          await peer.addIceCandidate(new RTCIceCandidate(candidateData));
        } catch (err) {
          console.warn('[WebRTC] addIceCandidate warning:', err);
        }
      } else {
        // Buffer ICE candidates arriving before setRemoteDescription resolves
        pendingCandidatesRef.current.push(candidateData);
      }
    };

    const init = async () => {
      try {
        if (!window.isSecureContext && window.location.hostname !== 'localhost') {
          console.warn("WebRTC requires secure context (HTTPS) for hardware media access.");
        }

        let activeIceConfig = defaultIceServersConfig;
        const abortCtrl = new AbortController();
        try {
          const iceRes = await fetch('/api/webrtc/ice', { signal: abortCtrl.signal });
          if (iceRes.ok) {
            const iceData = await iceRes.json();
            if (iceData?.iceServers) {
              activeIceConfig = {
                iceServers: iceData.iceServers,
                iceCandidatePoolSize: iceData.iceCandidatePoolSize || 10,
              };
            }
          }
        } catch (iceErr) {
          if (!isUnmounted) {
            console.warn('ICE server fetch failed, falling back to default STUN:', iceErr);
          }
        }

        if (isUnmounted) return;

        const peer = new RTCPeerConnection(activeIceConfig);
        pc.current = peer;

        peer.onconnectionstatechange = () => {
          if (!isUnmounted && pc.current) {
            setConnectionState(pc.current.connectionState);
          }
        };

        const rStream = new MediaStream();

        peer.ontrack = (event) => {
          const tracks = event.streams?.[0]?.getTracks() ?? (event.track ? [event.track] : []);
          let added = false;
          tracks.forEach((track) => {
            const alreadyAdded = rStream.getTracks().some((t) => t.id === track.id);
            if (!alreadyAdded) {
              rStream.addTrack(track);
              added = true;
            }
          });
          // Keep remoteStream null until at least one remote media track actually arrives
          // so awaiting-peer placeholders and simulators remain visible before media flows.
          if (!isUnmounted && added && rStream.getTracks().length > 0) {
            setRemoteStream(new MediaStream(rStream.getTracks()));
          }
        };

        const stream = await navigator.mediaDevices.getUserMedia({
          video: { width: { ideal: 1280 }, height: { ideal: 720 }, frameRate: { ideal: 30 } },
          audio: {
            echoCancellation: true,
            autoGainControl: false, // Preserves vocal amplitude perturbation (shimmer)
            noiseSuppression: false, // Preserves vocal glottal cycles & micro-tremor (jitter)
            channelCount: 1,
            sampleRate: { ideal: 48000 }
          }
        }).catch(err => {
          console.warn("UserMedia access fallback:", err.message);
          return null;
        });

        // Guard against unmount while waiting on camera/mic permissions
        if (isUnmounted) {
          stream?.getTracks().forEach((t) => t.stop());
          return;
        }

        if (stream) {
          localStreamRef.current = stream;
          setLocalStream(stream);
          stream.getTracks().forEach((track) => {
            peer.addTrack(track, stream);
          });
        }

        const callDoc = doc(db, 'calls', callId);
        const offerCandidates = collection(callDoc, 'offerCandidates');
        const answerCandidates = collection(callDoc, 'answerCandidates');

        peer.onicecandidate = (event) => {
          if (event.candidate) {
            const targetCollection = role === 'clinician' ? offerCandidates : answerCandidates;
            addDoc(targetCollection, event.candidate.toJSON()).catch(err => {
              console.warn("Firestore ICE write fallback:", err.message);
            });
          }
        };

        if (role === 'clinician') {
          const offerDescription = await peer.createOffer();
          if (isUnmounted) return;
          await peer.setLocalDescription(offerDescription);

          // Include tenant orgId, clinicianId, patientId to satisfy firestore.rules calls/{callId} contract
          const callPayload: Record<string, unknown> = {
            callId,
            offer: { sdp: offerDescription.sdp, type: offerDescription.type },
            answer: null,
            status: 'waiting',
            createdAt: Date.now(),
          };
          if (orgId) callPayload.orgId = orgId;
          if (clinicianId) callPayload.clinicianId = clinicianId;
          if (patientId) callPayload.patientId = patientId;

          await setDoc(callDoc, callPayload, { merge: true }).catch(err => {
            console.warn("Firestore offer write fallback:", err.message);
          });

          unsubCallDoc = onSnapshot(
            callDoc,
            async (snapshot) => {
              const data = snapshot.data();
              if (peer.signalingState !== 'closed' && !peer.currentRemoteDescription && data?.answer) {
                try {
                  const answerDescription = new RTCSessionDescription(data.answer);
                  await peer.setRemoteDescription(answerDescription);
                  await flushPendingCandidates();
                } catch (err) {
                  console.warn('[WebRTC] Remote answer apply warning:', err);
                }
              }
            },
            (error) => {
              console.warn("Firestore signaling read error suppressed:", error.message);
            }
          );

          unsubCandidates = onSnapshot(
            answerCandidates,
            (snapshot) => {
              snapshot.docChanges().forEach((change) => {
                if (change.type === 'added') {
                  const data = change.doc.data() as RTCIceCandidateInit;
                  if (data && data.candidate) {
                    void enqueueOrAddCandidate(data);
                  }
                }
              });
            },
            (error) => {
              console.warn("Firestore ICE read error suppressed:", error.message);
            }
          );

        } else if (role === 'patient') {
          unsubCallDoc = onSnapshot(
            callDoc,
            async (snapshot) => {
              const data = snapshot.data();
              if (peer.signalingState !== 'closed' && data?.offer && !peer.currentRemoteDescription) {
                try {
                  const offerDescription = new RTCSessionDescription(data.offer);
                  await peer.setRemoteDescription(offerDescription);
                  await flushPendingCandidates();

                  const answerDescription = await peer.createAnswer();
                  await peer.setLocalDescription(answerDescription);

                  await updateDoc(callDoc, {
                    answer: { type: answerDescription.type, sdp: answerDescription.sdp },
                    status: 'connected',
                  }).catch(err => {
                    console.warn("Firestore answer update fallback:", err.message);
                  });
                } catch (err) {
                  console.warn('[WebRTC] Offer/Answer negotiation warning:', err);
                }
              }
            },
            (error) => {
              console.warn("Firestore signaling read error suppressed:", error.message);
            }
          );

          unsubCandidates = onSnapshot(
            offerCandidates,
            (snapshot) => {
              snapshot.docChanges().forEach((change) => {
                if (change.type === 'added') {
                  const data = change.doc.data() as RTCIceCandidateInit;
                  if (data && data.candidate) {
                    void enqueueOrAddCandidate(data);
                  }
                }
              });
            },
            (error) => {
              console.warn("Firestore ICE read error suppressed:", error.message);
            }
          );
        }
      } catch (err) {
        console.warn("WebRTC Peer Connection initialization error handled:", err);
      }
    };

    void init();

    return () => {
      isUnmounted = true;
      pendingCandidatesRef.current = [];
      if (unsubCallDoc) unsubCallDoc();
      if (unsubCandidates) unsubCandidates();
      localStreamRef.current?.getTracks().forEach(t => t.stop());
      localStreamRef.current = null;
      if (pc.current && pc.current.signalingState !== 'closed') {
        pc.current.close();
      }
      pc.current = null;
    };
  }, [callId, role, orgId, clinicianId, patientId]);

  const toggleVideo = useCallback((enabled?: boolean) => {
    const stream = localStreamRef.current;
    // Fixed inverted logic: when no arg is provided, toggle current video state (isVideoOff true -> enable=true)
    const shouldEnable = enabled !== undefined ? enabled : isVideoOffRef.current;
    isVideoOffRef.current = !shouldEnable;
    setIsVideoOff(!shouldEnable);
    if (stream) {
      stream.getVideoTracks().forEach(t => { t.enabled = shouldEnable; });
    }
  }, []);

  const toggleAudio = useCallback((enabled?: boolean) => {
    const stream = localStreamRef.current;
    const shouldEnable = enabled !== undefined ? enabled : isMutedRef.current;
    isMutedRef.current = !shouldEnable;
    setIsMuted(!shouldEnable);
    if (stream) {
      stream.getAudioTracks().forEach(t => { t.enabled = shouldEnable; });
    }
  }, []);

  return { localStream, remoteStream, connectionState, isMuted, isVideoOff, toggleVideo, toggleAudio };
}
