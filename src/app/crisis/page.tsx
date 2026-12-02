'use client';

import React, { useState } from 'react';
import Link from 'next/link';
import { Phone, ShieldAlert, AlertTriangle, ExternalLink, ArrowLeft } from 'lucide-react';
import { VERIFIED_INDIA_CRISIS_HELPLINES, CRISIS_DISCLAIMER_TEXTS } from '@/lib/config/crisis-contacts';
import { SupportedLanguage } from '@/lib/consent/consent-store';
import { ThemeToggle } from '@/components/theme-toggle';

export default function CrisisHelpPage() {
  const [lang, setLang] = useState<SupportedLanguage>('en');

  const headers = {
    en: {
      title: 'India Mental Health Crisis & Emergency Helplines',
      subtitle: 'Free, confidential, 24/7 tele-psychiatric and emergency helplines verified for Indian patients and families.',
      immediateDanger: 'If you or someone around you is in immediate life-threatening physical danger, call 112 immediately or visit the casualty department of the nearest hospital.',
      lastVerified: 'All numbers verified against MoHFW, NIMHANS, and MHA directories: 24 October 2026',
      backToHome: 'Back to Clinic Portal',
    },
    hi: {
      title: 'भारत मानसिक स्वास्थ्य संकट एवं आपातकालीन हेल्पलाइन',
      subtitle: 'भारतीय मरीजों और परिवारों के लिए सत्यापित निःशुल्क, गोपनीय, 24/7 मानसिक स्वास्थ्य और आपातकालीन हेल्पलाइन।',
      immediateDanger: 'यदि आप या कोई अन्य व्यक्ति तत्काल जानलेवा खतरे में है, तो तुरंत 112 पर कॉल करें या नजदीकी अस्पताल के आपातकालीन विभाग में जाएं। [NEEDS HUMAN REVIEW]',
      lastVerified: 'सभी नंबर स्वास्थ्य मंत्रालय (MoHFW), NIMHANS और गृह मंत्रालय के अनुसार सत्यापित: 24 अक्टूबर 2026 [NEEDS HUMAN REVIEW]',
      backToHome: 'क्लिनिक पोर्टल पर वापस जाएं',
    },
    mr: {
      title: 'भारत मानसिक आरोग्य आपत्कालीन हेल्पलाइन',
      subtitle: 'भारतीय रुग्ण आणि कुटुंबांसाठी पडताळलेली मोफत, गोपनीय, २४/७ मानसिक आरोग्य आणि आपत्कालीन हेल्पलाइन.',
      immediateDanger: 'आपण किंवा आपल्या सभोवतालची कोणतीही व्यक्ती तात्काळ जीवघेण्या धोक्यात असल्यास, त्वरित ११२ वर कॉल करा किंवा जवळच्या रुग्णालयाशी संपर्क साधा. [NEEDS HUMAN REVIEW]',
      lastVerified: 'आरोग्य मंत्रालय (MoHFW), NIMHANS आणि गृह मंत्रालयानुसार सर्व क्रमांक पडताळलेले: २४ ऑक्टोबर २०२६ [NEEDS HUMAN REVIEW]',
      backToHome: 'क्लिनिक पोर्टलवर परत जा',
    },
  };

  const current = headers[lang] || headers.en;

  return (
    <div className="min-h-screen bg-background text-foreground flex flex-col justify-between p-4 sm:p-8 font-sans">
      <div className="max-w-4xl mx-auto w-full space-y-6">
        {/* Navigation, Language Picker & Theme Toggle */}
        <div className="flex flex-wrap items-center justify-between border-b border-border pb-4 gap-3">
          <Link
            href="/"
            className="inline-flex items-center gap-1.5 text-[13px] text-muted-foreground hover:text-foreground transition-colors"
          >
            <ArrowLeft className="w-3.5 h-3.5" strokeWidth={1.5} />
            <span>{current.backToHome}</span>
          </Link>

          <div className="flex items-center gap-2.5">
            <div className="flex items-center gap-1 bg-secondary border border-border p-1 rounded-lg text-xs font-medium">
              <button
                type="button"
                onClick={() => setLang('en')}
                className={`px-2.5 py-1 rounded-md transition-colors ${lang === 'en' ? 'bg-card text-foreground shadow-xs font-medium' : 'text-muted-foreground hover:text-foreground'}`}
              >
                English
              </button>
              <button
                type="button"
                onClick={() => setLang('hi')}
                className={`px-2.5 py-1 rounded-md transition-colors ${lang === 'hi' ? 'bg-card text-foreground shadow-xs font-medium' : 'text-muted-foreground hover:text-foreground'}`}
              >
                हिंदी
              </button>
              <button
                type="button"
                onClick={() => setLang('mr')}
                className={`px-2.5 py-1 rounded-md transition-colors ${lang === 'mr' ? 'bg-card text-foreground shadow-xs font-medium' : 'text-muted-foreground hover:text-foreground'}`}
              >
                मराठी
              </button>
            </div>
            <ThemeToggle variant="icon" />
          </div>
        </div>

        {/* Hero Section */}
        <div className="space-y-3">
          <div className="inline-flex items-center gap-2 px-3 py-1 bg-destructive/10 border border-destructive/30 rounded-full text-xs font-medium text-destructive">
            <ShieldAlert className="w-3.5 h-3.5" />
            <span>24/7 Verified Crisis Intervention (India)</span>
          </div>
          <h1 className="text-[26px] sm:text-[32px] font-medium tracking-[-0.02em] text-foreground leading-tight">
            {current.title}
          </h1>
          <p className="text-[14px] text-muted-foreground leading-relaxed">{current.subtitle}</p>
        </div>

        {/* Immediate Danger Banner */}
        <div className="p-4 bg-destructive/10 border-2 border-destructive rounded-2xl flex flex-col sm:flex-row items-start sm:items-center justify-between gap-4">
          <div className="space-y-1">
            <div className="flex items-center gap-2 text-destructive font-medium text-[14px]">
              <AlertTriangle className="w-4 h-4 shrink-0" />
              <span>Immediate Life-Threatening Emergency</span>
            </div>
            <p className="text-[12px] text-foreground/90 leading-relaxed">{current.immediateDanger}</p>
          </div>
          <a
            href="tel:112"
            className="w-full sm:w-auto inline-flex items-center justify-center gap-2 px-5 py-3 rounded-xl bg-destructive hover:opacity-90 text-white font-medium text-xs transition-opacity shrink-0 whitespace-nowrap"
          >
            <Phone className="w-4 h-4" />
            <span>Dial 112 (National ERSS)</span>
          </a>
        </div>

        {/* Regulatory Disclaimer */}
        <div className="p-3.5 bg-amber-500/10 border border-amber-500/30 rounded-xl text-xs text-amber-800 dark:text-amber-300 flex gap-2.5">
          <AlertTriangle className="w-4 h-4 shrink-0 mt-0.5" />
          <div>{CRISIS_DISCLAIMER_TEXTS[lang]}</div>
        </div>

        {/* Verified Helplines Grid */}
        <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
          {VERIFIED_INDIA_CRISIS_HELPLINES.map((line) => {
            const name = line.name[lang] || line.name.en;
            return (
              <div
                key={line.id}
                className="p-5 rounded-xl border border-border bg-card flex flex-col justify-between space-y-4"
              >
                <div className="space-y-2">
                  <div className="flex items-start justify-between gap-2">
                    <h3 className="font-medium text-[15px] text-foreground">{name}</h3>
                    {line.tollFree && (
                      <span className="text-[10px] font-mono uppercase tracking-wider px-2 py-0.5 bg-[#16A34A]/10 text-[#15803D] dark:text-[#4ADE80] border border-[#16A34A]/25 rounded-full shrink-0">
                        Toll-Free
                      </span>
                    )}
                  </div>
                  <div className="text-xs text-muted-foreground space-y-0.5">
                    <div>
                      <strong className="text-foreground">Operating:</strong> {line.operatingHours}
                    </div>
                    <div>
                      <strong className="text-foreground">Authority:</strong> {line.governingBody}
                    </div>
                  </div>
                  <p className="text-xs text-muted-foreground italic pt-1">{line.primaryFocus}</p>
                </div>

                <div className="pt-3 border-t border-border flex items-center justify-between gap-2">
                  <a
                    href={`tel:${line.dialNumber}`}
                    className="flex-1 inline-flex items-center justify-center gap-2 py-2.5 px-4 rounded-xl bg-foreground hover:opacity-90 text-background text-xs font-medium transition-opacity"
                  >
                    <Phone className="w-3.5 h-3.5 text-destructive" />
                    <span>Call {line.displayNumber}</span>
                  </a>
                  <a
                    href={line.officialSourceUrl}
                    target="_blank"
                    rel="noopener noreferrer"
                    aria-label={`Official website for ${name}`}
                    className="p-2.5 rounded-xl border border-border bg-background hover:bg-secondary text-muted-foreground hover:text-foreground transition-colors"
                  >
                    <ExternalLink className="w-4 h-4" />
                  </a>
                </div>
              </div>
            );
          })}
        </div>
      </div>

      {/* Footer */}
      <footer className="max-w-4xl mx-auto w-full pt-8 mt-8 border-t border-border text-center text-xs text-muted-foreground">
        <p>{current.lastVerified}</p>
      </footer>
    </div>
  );
}
