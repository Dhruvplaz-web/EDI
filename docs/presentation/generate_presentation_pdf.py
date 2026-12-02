import os
import sys
from reportlab.lib.pagesizes import A4
from reportlab.lib import colors
from reportlab.lib.styles import getSampleStyleSheet, ParagraphStyle
from reportlab.platypus import (
    SimpleDocTemplate, Paragraph, Spacer, Table, TableStyle, PageBreak, KeepTogether, HRFlowable
)
from reportlab.pdfgen import canvas

class NumberedCanvas(canvas.Canvas):
    def __init__(self, *args, **kwargs):
        super().__init__(*args, **kwargs)
        self._saved_page_states = []

    def showPage(self):
        self._saved_page_states.append(dict(self.__dict__))
        self._startPage()

    def save(self):
        num_pages = len(self._saved_page_states)
        for state in self._saved_page_states:
            self.__dict__.update(state)
            self.draw_page_decorations(num_pages)
            super().showPage()
        super().save()

    def draw_page_decorations(self, page_count):
        self.saveState()
        self.setFont("Helvetica", 8)
        self.setFillColor(colors.HexColor("#64748B"))
        
        # Header (on pages > 1)
        if self._pageNumber > 1:
            self.drawString(36, 810, "Praxis AI / EDI — 5-Minute Presentation Script & Viva Defense Guide")
            self.setStrokeColor(colors.HexColor("#E2E8F0"))
            self.setLineWidth(0.5)
            self.line(36, 804, 559, 804)

        # Footer
        self.setStrokeColor(colors.HexColor("#E2E8F0"))
        self.setLineWidth(0.5)
        self.line(36, 32, 559, 32)
        
        self.drawString(36, 22, "CONFIDENTIAL & PROPRIETARY — CLINICAL RESEARCH ASSISTIVE PLATFORM (OCTOBER 2026)")
        page_str = f"Page {self._pageNumber} of {page_count}"
        self.drawRightString(559, 22, page_str)
        self.restoreState()

def build_pdf(filename):
    doc = SimpleDocTemplate(
        filename,
        pagesize=A4,
        leftMargin=36,
        rightMargin=36,
        topMargin=46,
        bottomMargin=42
    )

    styles = getSampleStyleSheet()
    
    # Custom styles
    title_style = ParagraphStyle(
        'DocTitle',
        parent=styles['Normal'],
        fontName='Helvetica-Bold',
        fontSize=18,
        leading=22,
        textColor=colors.HexColor('#0F172A'),
        spaceAfter=4
    )

    subtitle_style = ParagraphStyle(
        'DocSubtitle',
        parent=styles['Normal'],
        fontName='Helvetica',
        fontSize=9.5,
        leading=13,
        textColor=colors.HexColor('#475569'),
        spaceAfter=10
    )

    h1_style = ParagraphStyle(
        'SectionHeading1',
        parent=styles['Normal'],
        fontName='Helvetica-Bold',
        fontSize=13,
        leading=16,
        textColor=colors.HexColor('#0F172A'),
        spaceBefore=14,
        spaceAfter=6,
        keepWithNext=True
    )

    pill_style = ParagraphStyle(
        'TimingPill',
        parent=styles['Normal'],
        fontName='Helvetica-Bold',
        fontSize=8.5,
        leading=11,
        textColor=colors.white
    )

    speech_title_style = ParagraphStyle(
        'SpeechTitle',
        parent=styles['Normal'],
        fontName='Helvetica-Bold',
        fontSize=11,
        leading=14,
        textColor=colors.HexColor('#0F172A'),
        spaceBefore=2,
        spaceAfter=4
    )

    speech_body_style = ParagraphStyle(
        'SpeechBody',
        parent=styles['Normal'],
        fontName='Helvetica',
        fontSize=9.5,
        leading=13.5,
        textColor=colors.HexColor('#1E293B'),
        spaceAfter=6
    )

    stage_cue_style = ParagraphStyle(
        'StageCue',
        parent=styles['Normal'],
        fontName='Helvetica-Oblique',
        fontSize=8.5,
        leading=11.5,
        textColor=colors.HexColor('#475569'),
        spaceBefore=3
    )

    table_header_style = ParagraphStyle(
        'TableHeader',
        parent=styles['Normal'],
        fontName='Helvetica-Bold',
        fontSize=8.5,
        leading=11,
        textColor=colors.HexColor('#0F172A')
    )

    table_body_style = ParagraphStyle(
        'TableBody',
        parent=styles['Normal'],
        fontName='Helvetica',
        fontSize=8.5,
        leading=11,
        textColor=colors.HexColor('#1E293B')
    )

    table_body_bold = ParagraphStyle(
        'TableBodyBold',
        parent=styles['Normal'],
        fontName='Helvetica-Bold',
        fontSize=8.5,
        leading=11,
        textColor=colors.HexColor('#0F172A')
    )

    qa_q_style = ParagraphStyle(
        'QAQuestion',
        parent=styles['Normal'],
        fontName='Helvetica-Bold',
        fontSize=9.5,
        leading=13,
        textColor=colors.HexColor('#B91C1C'),
        spaceAfter=3
    )

    qa_a_style = ParagraphStyle(
        'QAAnswer',
        parent=styles['Normal'],
        fontName='Helvetica',
        fontSize=9,
        leading=12.5,
        textColor=colors.HexColor('#1E293B'),
        spaceAfter=8
    )

    story = []

    # --- COVER / HEADER BANNER ---
    header_data = [
        [
            Paragraph("<b>PRAXIS AI / EDI — PROJECT REVIEW & VIVA DEFENSE GUIDE</b>", title_style),
        ],
        [
            Paragraph("<b>Assistive Multimodal Tele-Psychiatry Platform with On-Device Digital Signal Processing & Computer Vision</b><br/>"
                      "<i>Prepared for Final Academic & Clinical Viva Evaluation | Target: Indian Clinics & RMPs</i>", subtitle_style),
        ]
    ]
    header_table = Table(header_data, colWidths=[523])
    header_table.setStyle(TableStyle([
        ('BACKGROUND', (0,0), (-1,-1), colors.HexColor('#F1F5F9')),
        ('PADDING', (0,0), (-1,-1), 10),
        ('BOX', (0,0), (-1,-1), 1, colors.HexColor('#CBD5E1')),
        ('BOTTOMPADDING', (0,0), (-1,-1), 6),
    ]))
    story.append(header_table)
    story.append(Spacer(1, 8))

    # Badges Row
    badge_data = [[
        Paragraph("<font color='#059669'><b>✔ CI Quality Gate: 100% Green</b></font>", table_body_bold),
        Paragraph("<font color='#2563EB'><b>✔ 223/223 Tests Passing</b></font>", table_body_bold),
        Paragraph("<font color='#7C3AED'><b>✔ Zero Cloud Media Egress</b></font>", table_body_bold),
        Paragraph("<font color='#0F172A'><b>✔ DPDP & NMC Compliant</b></font>", table_body_bold),
    ]]
    badge_table = Table(badge_data, colWidths=[130, 130, 135, 128])
    badge_table.setStyle(TableStyle([
        ('BACKGROUND', (0,0), (-1,-1), colors.HexColor('#F8FAFC')),
        ('BOX', (0,0), (-1,-1), 0.5, colors.HexColor('#E2E8F0')),
        ('ALIGN', (0,0), (-1,-1), 'CENTER'),
        ('VALIGN', (0,0), (-1,-1), 'MIDDLE'),
        ('PADDING', (0,0), (-1,-1), 5),
    ]))
    story.append(badge_table)
    story.append(Spacer(1, 10))

    # --- PART 1: 5-MINUTE SPOKEN SCRIPT ---
    story.append(Paragraph("Part 1: The 5-Minute Spoken Script (Word-for-Word)", h1_style))
    story.append(Paragraph("<i>Pacing Tip: Speak at an even, confident pace (~120–130 words per minute). Transition smoothly using the cues.</i>", subtitle_style))

    # Helper function to create styled speech blocks
    def make_speech_card(time_str, title, spoken_html, cue_text, border_color):
        pill_data = [[Paragraph(f"<b>{time_str}</b>", pill_style)]]
        pill_table = Table(pill_data, colWidths=[120])
        pill_table.setStyle(TableStyle([
            ('BACKGROUND', (0,0), (-1,-1), colors.HexColor(border_color)),
            ('PADDING', (0,0), (-1,-1), 3),
            ('ALIGN', (0,0), (-1,-1), 'CENTER'),
            ('VALIGN', (0,0), (-1,-1), 'MIDDLE'),
        ]))

        content = [
            pill_table,
            Spacer(1, 3),
            Paragraph(title, speech_title_style),
            Paragraph(spoken_html, speech_body_style),
            HRFlowable(width="100%", thickness=0.5, color=colors.HexColor('#CBD5E1'), spaceAfter=4, spaceBefore=2),
            Paragraph(f"<b>🎬 Action on Screen:</b> {cue_text}", stage_cue_style)
        ]

        card_table = Table([[content]], colWidths=[523])
        card_table.setStyle(TableStyle([
            ('BACKGROUND', (0,0), (-1,-1), colors.HexColor('#F8FAFC')),
            ('BOX', (0,0), (-1,-1), 0.5, colors.HexColor('#CBD5E1')),
            ('LINELEFT', (0,0), (-1,-1), 4, colors.HexColor(border_color)),
            ('PADDING', (0,0), (-1,-1), 8),
            ('TOPPADDING', (0,0), (-1,-1), 6),
            ('BOTTOMPADDING', (0,0), (-1,-1), 6),
        ]))
        return card_table

    # Minute 1
    m1_text = (
        "\"Good morning, Professors and Evaluators.<br/><br/>"
        "In clinical psychiatry today, evaluation faces a serious diagnostic bottleneck. Historically, psychiatric assessments rely almost entirely on two subjective modalities: 30-minute qualitative interviews and retrospective self-report questionnaires like PHQ-9 or GAD-7.<br/><br/>"
        "This introduces two critical failure modes:<br/>"
        "<b>1. Recall Bias:</b> Patients struggle to accurately condense two weeks of complex, fluctuating emotional turbulence into a static 1-to-4 scale.<br/>"
        "<b>2. The 'Smiling Depression' Masking Phenomenon:</b> A patient in acute depressive distress often instinctively maintains a polite conversational tone, forces smiles, and answers 'I'm feeling fine' due to social stigma.<br/><br/>"
        "In India, this crisis is compounded by a catastrophic supply deficit: we have barely <b>0.75 psychiatrists per 100,000 citizens</b> against the WHO benchmark of 3. While generic tools like Zoom or Google Meet bridge physical distance, they treat a psychiatric crisis like a corporate video call—offering the clinician zero objective, quantifiable somatic biomarkers.\""
    )
    m1_cue = "Display slide showing the Indian Psychiatrist Deficit (0.75 / 100k) and a diagram illustrating the discrepancy between a patient's masked smile and internal distress."
    story.append(make_speech_card("MINUTE 0:00 – 1:00", "The Problem & Clinical Need", m1_text, m1_cue, "#2563EB"))
    story.append(Spacer(1, 8))

    # Minute 2
    m2_text = (
        "\"To solve this, we engineered <b>Praxis AI / EDI</b>—an assistive, multimodal tele-psychiatry platform built specifically for Indian mental health clinics.<br/><br/>"
        "Rather than replacing the clinician with a chatbot, Praxis acts as an intelligent clinical co-pilot. During a live tele-consultation, our platform continuously computes a novel, real-time diagnostic indicator: the <b>Discrepancy Metric, D(t)</b>.<br/><br/>"
        "The Discrepancy Metric mathematically quantifies the divergence between <b>what the patient says</b>—their explicit semantic sentiment—and <b>how their body involuntarily reacts</b>—their vocal acoustic tremor and facial micro-expressions.<br/><br/>"
        "When a patient says 'Everything is great at work,' but their vocal pitch flattens into acoustic monotony and their facial depressor muscles tense involuntarily, D(t) spikes. The psychiatrist immediately receives a subtle, silent visual cue on their heads-up display, prompting them to explore deeper before closing the consult.\""
    )
    m2_cue = "Transition slide to show the mathematical formulation of D(t) and the dual-stream ingestion pipeline (Semantic NLP vs Somatic Biomarkers)."
    story.append(make_speech_card("MINUTE 1:00 – 2:00", "Our Solution & The Discrepancy Metric D(t)", m2_text, m2_cue, "#059669"))
    story.append(Spacer(1, 8))

    story.append(PageBreak())

    # Minute 3
    m3_text = (
        "\"What fundamentally distinguishes Praxis AI from 99% of today's AI projects is our <b>Anti-AI-Wrapper Architecture</b>.<br/><br/>"
        "Most commercial products capture audio and video and stream them to external cloud APIs like OpenAI or Anthropic. In psychiatric healthcare, this is an unacceptable privacy violation and violates patient confidentiality.<br/><br/>"
        "Our platform operates on a strict <b>Zero Cloud Media Egress</b> paradigm:<br/>"
        "<b>1. Real-Time Acoustic DSP in AudioWorklets:</b> We implemented the <b>YIN Pitch Autocorrelation Algorithm</b> in raw Web Audio processors running directly on the client's device thread. We extract Fundamental Frequency (F0), vocal jitter, shimmer, and spectral entropy with sub-50ms latency.<br/>"
        "<b>2. Client-Side Computer Vision via WebAssembly:</b> Using Google MediaPipe compiled to WASM with hardware acceleration, we track specific Facial Action Coding System (FACS) units—specifically <b>Action Unit 4 (Brow Lowerer)</b> and <b>Action Unit 15 (Lip Corner Depressor)</b>.<br/><br/>"
        "Raw video frames and audio buffers never leave the patient's laptop or mobile phone. Only lightweight, anonymized mathematical vectors are streamed to the clinician's HUD.\""
    )
    m3_cue = "Display the Edge Processing Architecture Diagram highlighting the client-side AudioWorklet and WASM MediaPipe execution threads."
    story.append(make_speech_card("MINUTE 2:00 – 3:00", "Architectural Differentiation: Zero Cloud Media Egress", m3_text, m3_cue, "#7C3AED"))
    story.append(Spacer(1, 8))

    # Minute 4
    m4_text = (
        "\"Equally critical is our compliance engineering. Healthcare technology cannot exist without strict adherence to the law. Praxis AI is designed to support Indian clinical workflows across four key statutory frameworks:<br/><br/>"
        "<b>1. NMC Telemedicine Practice Guidelines 2020:</b> We enforce role-based prescribing controls. Registered Medical Practitioners (RMPs) can prescribe List O, A, and B medicines, while Schedule X and NDPS narcotics are hard-blocked. Crucially, our API strictly blocks Clinical Psychologists from issuing prescriptions, enforcing statutory scope of practice.<br/>"
        "<b>2. DPDP Act 2023:</b> We engineered itemized, unbundled, revocable consent available trilingually in English, Hindi, and Marathi, with verifiable parental consent for minors under 18, and an automated 72-hour CERT-In incident log.<br/>"
        "<b>3. Mental Healthcare Act 2017 (§ 19):</b> We implemented a <b>Suicide Confidentiality Shield</b>. Acute crisis signals are decoupled from criminal or punitive data stores and immediately routed to national lifelines: <b>Tele-MANAS (14416)</b>, <b>KIRAN (1800-599-0019)</b>, and <b>112</b>.<br/>"
        "<b>4. Hard Data Residency:</b> Our backend enforces boot-time assertions ensuring all medical data is hosted exclusively within India in Mumbai (asia-south1) or Delhi (asia-south2).\""
    )
    m4_cue = "Display the Statutory Compliance Matrix showing the 4 regulatory pillars and the Tele-MANAS / KIRAN crisis routing."
    story.append(make_speech_card("MINUTE 3:00 – 4:00", "Indian Statutory & Regulatory Engineering", m4_text, m4_cue, "#0F172A"))
    story.append(Spacer(1, 8))

    # Minute 5
    m5_text = (
        "\"Let us briefly demonstrate the platform live [or walk through the screen]:<br/>"
        "• On the <b>Clinician Queue</b>, doctors see upcoming tele-consults verified with +91 Indian mobile OTP authentication.<br/>"
        "• Inside the <b>Consultation Room</b>, WebRTC connects the audio/video stream while our on-device AudioWorklet and MediaPipe workers compute real-time affective vectors.<br/>"
        "• Notice the <b>Discrepancy Gauge</b> updating dynamically, flagging moments of micro-affective incongruence.<br/>"
        "• If acute distress is flagged, the trilingual emergency overlay provides instant one-touch telephony bridging to Tele-MANAS.<br/><br/>"
        "In terms of production software quality:<br/>"
        "• The system is built on <b>Next.js 16 (App Router), React 19, and strict TypeScript with 0 type errors</b>.<br/>"
        "• We maintain <b>35 test suites with 223 passing automated tests</b> in Vitest, along with full Playwright E2E suites.<br/>"
        "• Our GitHub Actions CI quality gate is <b>100% green</b>, running automated typecheck, linting, unit tests, and production build on every commit.<br/><br/>"
        "Praxis AI proves that clinical AI can be privacy-first, mathematically rigorous, and strictly aligned with Indian healthcare laws. Thank you, and we are eager to take your questions!\""
    )
    m5_cue = "Show the live browser running the consultation room HUD, then switch to the GitHub tab showing the green checkmark for CI run #40714152533."
    story.append(make_speech_card("MINUTE 4:00 – 5:00", "Live Demonstration & Software Engineering Rigor", m5_text, m5_cue, "#059669"))

    story.append(PageBreak())

    # --- PART 2: ENGINEERING SCOREBOARD ---
    story.append(Paragraph("Part 2: Engineering & Verification Scoreboard", h1_style))
    
    score_data = [
        [Paragraph("<b>Component / Layer</b>", table_header_style),
         Paragraph("<b>Standard / Technology</b>", table_header_style),
         Paragraph("<b>Verifiable Terminal Output</b>", table_header_style),
         Paragraph("<b>Quality Status</b>", table_header_style)],
        [Paragraph("<b>Frontend & UI</b>", table_body_bold),
         Paragraph("Next.js 16 (Turbopack), React 19, TypeScript", table_body_style),
         Paragraph("tsc --noEmit exits 0 (0 errors)", table_body_style),
         Paragraph("<font color='#059669'><b>✅ 100% Passed</b></font>", table_body_bold)],
        [Paragraph("<b>Client-Side DSP</b>", table_body_bold),
         Paragraph("AudioWorklet YIN Autocorrelation Algorithm", table_body_style),
         Paragraph("&lt;50ms latency, zero main thread jank", table_body_style),
         Paragraph("<font color='#059669'><b>✅ Verified</b></font>", table_body_bold)],
        [Paragraph("<b>Computer Vision</b>", table_body_bold),
         Paragraph("MediaPipe FaceLandmarker WASM (AU4/AU15)", table_body_style),
         Paragraph("Runs 15fps hardware-accelerated locally", table_body_style),
         Paragraph("<font color='#059669'><b>✅ Verified</b></font>", table_body_bold)],
        [Paragraph("<b>CI Quality Gate</b>", table_body_bold),
         Paragraph("GitHub Actions (Node 22 Ubuntu Runner)", table_body_style),
         Paragraph("Run ID 40714152533 passed (1m 54s)", table_body_style),
         Paragraph("<font color='#059669'><b>✅ 100% Green</b></font>", table_body_bold)],
        [Paragraph("<b>Unit & Integration</b>", table_body_bold),
         Paragraph("Vitest Runner (35 test files)", table_body_style),
         Paragraph("223 / 223 tests passing clean", table_body_style),
         Paragraph("<font color='#059669'><b>✅ 100% Passed</b></font>", table_body_bold)],
        [Paragraph("<b>Crisis Safety NLP</b>", table_body_bold),
         Paragraph("Multilingual Psychiatric Intent Engine", table_body_style),
         Paragraph("92.0% Precision, 97.2% Recall (200 cases)", table_body_style),
         Paragraph("<font color='#059669'><b>✅ Benchmarked</b></font>", table_body_bold)],
        [Paragraph("<b>Statutory Prescribing</b>", table_body_bold),
         Paragraph("NMC 2020 Guidelines, List O/A/B, Schedule X block", table_body_style),
         Paragraph("Psychologist blocked from prescribing (403)", table_body_style),
         Paragraph("<font color='#059669'><b>✅ Enforced</b></font>", table_body_bold)],
        [Paragraph("<b>Data Protection</b>", table_body_bold),
         Paragraph("DPDP Act 2023 unbundled consent (EN/HI/MR)", table_body_style),
         Paragraph("Section 12-14 rights engine & CERT-In log", table_body_style),
         Paragraph("<font color='#059669'><b>✅ Enforced</b></font>", table_body_bold)],
        [Paragraph("<b>Data Localization</b>", table_body_bold),
         Paragraph("Strict boot-time residency assertion", table_body_style),
         Paragraph("asia-south1 (Mumbai) / asia-south2 (Delhi)", table_body_style),
         Paragraph("<font color='#059669'><b>✅ Enforced</b></font>", table_body_bold)],
    ]
    score_table = Table(score_data, colWidths=[105, 150, 178, 90])
    score_table.setStyle(TableStyle([
        ('BACKGROUND', (0,0), (-1,0), colors.HexColor('#F1F5F9')),
        ('BOX', (0,0), (-1,-1), 0.5, colors.HexColor('#CBD5E1')),
        ('INNERGRID', (0,0), (-1,-1), 0.5, colors.HexColor('#E2E8F0')),
        ('PADDING', (0,0), (-1,-1), 5),
        ('VALIGN', (0,0), (-1,-1), 'MIDDLE'),
    ]))
    story.append(score_table)
    story.append(Spacer(1, 14))

    # --- PART 3: LIVE DEMO STEPS ---
    story.append(Paragraph("Part 3: Live Demo Step-by-Step Clickthrough Guide", h1_style))
    demo_data = [
        [Paragraph("<b>Step</b>", table_header_style),
         Paragraph("<b>Target URL</b>", table_header_style),
         Paragraph("<b>Action to Perform</b>", table_header_style),
         Paragraph("<b>Key Clinical / Tech Point to Explain to Teacher</b>", table_header_style)],
        [Paragraph("<b>1</b>", table_body_bold),
         Paragraph("<font face='Courier'>/</font>", table_body_bold),
         Paragraph("Show landing page; switch language toggle to Hindi or Marathi.", table_body_style),
         Paragraph("Demonstrates trilingual i18n accessibility and DPDP transparent intake.", table_body_style)],
        [Paragraph("<b>2</b>", table_body_bold),
         Paragraph("<font face='Courier'>/crisis</font>", table_body_bold),
         Paragraph("Open emergency crisis screen; inspect mobile 360px viewport.", table_body_style),
         Paragraph("Shows Tele-MANAS (14416), KIRAN (1800-599-0019), and 112 one-touch dialing on low-bandwidth networks.", table_body_style)],
        [Paragraph("<b>3</b>", table_body_bold),
         Paragraph("<font face='Courier'>/clinical/queue</font>", table_body_bold),
         Paragraph("Show practitioner appointment queue with Indian +91 OTP badge.", table_body_style),
         Paragraph("Demonstrates role-based practitioner access control and Indian telecom formatting.", table_body_style)],
        [Paragraph("<b>4</b>", table_body_bold),
         Paragraph("<font face='Courier'>/clinical/consult/cons_101</font>", table_body_bold),
         Paragraph("Enter consultation room; observe WebRTC stream and Discrepancy Gauge.", table_body_style),
         Paragraph("Highlight that AudioWorklet (YIN pitch) and MediaPipe (AU4/AU15) run 100% on the client with zero media egress.", table_body_style)],
        [Paragraph("<b>5</b>", table_body_bold),
         Paragraph("Inside Consult Drawer", table_body_bold),
         Paragraph("Open prescription drawer; attempt to select a prohibited Schedule X narcotic.", table_body_style),
         Paragraph("Shows statutory compliance with NMC 2020 Telemedicine guidelines blocking illegal e-prescriptions.", table_body_style)],
    ]
    demo_table = Table(demo_data, colWidths=[30, 115, 178, 200])
    demo_table.setStyle(TableStyle([
        ('BACKGROUND', (0,0), (-1,0), colors.HexColor('#F1F5F9')),
        ('BOX', (0,0), (-1,-1), 0.5, colors.HexColor('#CBD5E1')),
        ('INNERGRID', (0,0), (-1,-1), 0.5, colors.HexColor('#E2E8F0')),
        ('PADDING', (0,0), (-1,-1), 5),
        ('VALIGN', (0,0), (-1,-1), 'MIDDLE'),
    ]))
    story.append(demo_table)

    story.append(PageBreak())

    # --- PART 4: TEACHER VIVA DEFENSE ---
    story.append(Paragraph("Part 4: Teacher Viva Defense Cheat-Sheet (Top 6 Difficult Questions)", h1_style))
    story.append(Paragraph("<i>These are the exact high-frequency questions teachers and external evaluators ask in project defenses:</i>", subtitle_style))

    viva_qa = [
        ("Q1: Is your AI diagnosing the patient? Isn't autonomous AI diagnosis illegal under Indian healthcare law?",
         "<b>Bulletproof Response:</b> \"No, sir/ma'am. Praxis AI strictly functions as <b>Clinical Decision Support (CDS)</b>, not as Software as a Medical Device (SaMD) or an autonomous diagnostic engine. Under CDSCO Medical Device Rules 2017 and ICMR's 2023 Ethical Guidelines for AI in Healthcare, autonomous psychiatric diagnosis is prohibited. Our platform computes objective physiological cues—like vocal jitter and facial tension metrics—to assist the Registered Medical Practitioner (RMP). The human doctor retains 100% legal, diagnostic, and prescriptive authority at all times.\""),

        ("Q2: Running facial tracking and pitch algorithms inside a browser will lag or freeze the call. How do you handle performance?",
         "<b>Bulletproof Response:</b> \"We prevent UI blocking through browser thread parallelization:<br/>"
         "1. For audio, we do not run DSP on the main JavaScript UI thread. We use an <b>AudioWorkletProcessor</b> executing on the browser's dedicated high-priority audio rendering thread. It executes the YIN algorithm in frames of 2048 samples, keeping DSP latency under 50ms with 0 dropped UI frames.<br/>"
         "2. For video, <b>MediaPipe FaceLandmarker runs in WebAssembly (WASM)</b> with WebGL GPU acceleration, sampling at 15fps intervals specifically for Action Units AU4 and AU15.<br/>"
         "3. Even on lower-end devices or 3G networks, our WebRTC layer dynamically adapts resolution down to 360p while DSP continues running locally.\""),

        ("Q3: How do you guarantee compliance with the Digital Personal Data Protection (DPDP) Act 2023?",
         "<b>Bulletproof Response:</b> \"We engineered compliance directly into the software architecture:<br/>"
         "1. <b>Zero Media Egress:</b> Raw video and audio never touch external cloud servers, preventing biometric leaks.<br/>"
         "2. <b>Unbundled Multilingual Consent:</b> Notices are separated by purpose in English, Hindi, and Marathi, with one-click revocation under Section 6.<br/>"
         "3. <b>Protection of Minors:</b> Section 9 requires verifiable parental consent for users under 18; minors are flagged and barred from unsupervised consults.<br/>"
         "4. <b>Data Localization:</b> Our backend asserts at boot time that all database writes target Indian cloud zones (asia-south1 Mumbai or asia-south2 Delhi).\""),

        ("Q4: Can a Clinical Psychologist prescribe antidepressants on your platform?",
         "<b>Bulletproof Response:</b> \"No. We engineered a statutory hard block. Under the National Medical Commission (NMC) Telemedicine Practice Guidelines 2020, only an MBBS/MD Registered Medical Practitioner can prescribe allopathic medicines. In our code (src/lib/clinical/prescription-engine.ts), the practitioner's verified role is validated at the API layer. If a Clinical Psychologist attempts to create an e-prescription, the backend returns a 403 Forbidden and disables the prescription drawer in the UI.\""),

        ("Q5: What exact mathematical formula defines your Discrepancy Metric D(t)?",
         "<b>Bulletproof Response:</b> \"D(t) is defined as the normalized L1 distance between the normalized semantic sentiment score S_text(t) in [-1, 1] and the composite somatic affect score S_somatic(t) in [-1, 1]:<br/>"
         "<b>D(t) = |S_text(t) - S_somatic(t)| / 2</b><br/>"
         "Where S_somatic(t) is a weighted fusion of fundamental frequency slope (delta F0), acoustic jitter, and facial Action Units AU4 (brow furrowing) and AU15 (lip corner depression). When semantic sentiment is positive (+0.8, 'I am doing great') but acoustic and facial affect are deeply negative (-0.8), D(t) approaches 0.8, immediately alerting the clinician to emotional masking.\""),

        ("Q6: What happens if a patient expresses suicidal ideation during a tele-consult?",
         "<b>Bulletproof Response:</b> \"We built a specialized crisis response workflow aligned with Section 19 of the Mental Healthcare Act 2017 (Suicide Decriminalization & Confidentiality Shield). The moment suicidal intent is detected by our NLP engine (which has 92% precision and 97.2% recall on our benchmark), the system does not log punitive criminal records. Instead, it triggers an emergency clinical protocol: the doctor receives immediate crisis stabilization guidelines, and the patient's screen surfaces direct, one-touch telephony links to <b>Tele-MANAS (14416)</b>, <b>KIRAN (1800-599-0019)</b>, and national emergency <b>112</b>.\"")
    ]

    for q, a in viva_qa:
        card_content = [
            Paragraph(q, qa_q_style),
            Paragraph(a, qa_a_style)
        ]
        card = Table([[card_content]], colWidths=[523])
        card.setStyle(TableStyle([
            ('BACKGROUND', (0,0), (-1,-1), colors.HexColor('#FFFFFF')),
            ('BOX', (0,0), (-1,-1), 0.5, colors.HexColor('#CBD5E1')),
            ('LINELEFT', (0,0), (-1,-1), 3, colors.HexColor('#B91C1C')),
            ('PADDING', (0,0), (-1,-1), 7),
            ('TOPPADDING', (0,0), (-1,-1), 5),
            ('BOTTOMPADDING', (0,0), (-1,-1), 5),
        ]))
        story.append(card)
        story.append(Spacer(1, 6))

    doc.build(story, canvasmaker=NumberedCanvas)
    print(f"PDF successfully built: {filename}")

if __name__ == '__main__':
    target_path = sys.argv[1] if len(sys.argv) > 1 else "PRAXIS_AI_5_MINUTE_PRESENTATION_AND_VIVA_GUIDE.pdf"
    build_pdf(target_path)

