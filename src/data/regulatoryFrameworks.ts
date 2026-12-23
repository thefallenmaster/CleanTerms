export interface RegulatoryFramework {
  id: string;
  jurisdiction: string;
  agencyName: string;
  acronym: string;
  statute: string;
  focus: string;
  accent: 'indigo' | 'emerald' | 'sky' | 'amber';
}

export const REGULATORY_FRAMEWORKS: RegulatoryFramework[] = [
  {
    id: 'us-federal',
    jurisdiction: 'United States',
    agencyName: 'Federal Trade Commission & CFPB',
    acronym: 'FTC · CFPB · CPPA',
    statute: 'FTC Act Sec. 5 & CCPA/CPRA',
    focus: 'Targets deceptive auto-renewals, dark patterns, data-broker sales, and unfair forced arbitration.',
    accent: 'indigo',
  },
  {
    id: 'eu-edpb',
    jurisdiction: 'European Union',
    agencyName: 'European Data Protection Board',
    acronym: 'EDPB · EU',
    statute: 'GDPR (Reg. 2016/679)',
    focus: 'Requires freely given consent, transparent purpose limits, right to erasure, and data portability.',
    accent: 'sky',
  },
  {
    id: 'uk-ico',
    jurisdiction: 'United Kingdom',
    agencyName: "Information Commissioner's Office",
    acronym: 'ICO · UK',
    statute: 'UK GDPR & Data Protection Act 2018',
    focus: 'Enforces plain-language privacy notices, lawful tracking boundaries, and fair billing disclosures.',
    accent: 'emerald',
  },
  {
    id: 'global-standards',
    jurisdiction: 'India · Canada · Australia',
    agencyName: 'MeitY, OPC & OAIC Authorities',
    acronym: 'DPDP · PIPEDA · OAIC',
    statute: 'DPDP Act 2023 & Privacy Principles',
    focus: 'Protects verifiable user consent, grievance redressal, withdrawal rights, and retention limits.',
    accent: 'amber',
  },
];

export const REGULATORY_BADGE_LIST = [
  { code: 'FTC', label: 'Federal Trade Commission (US)' },
  { code: 'CFPB', label: 'Consumer Financial Protection Bureau (US)' },
  { code: 'CPPA', label: 'California Privacy Protection Agency (US)' },
  { code: 'EDPB', label: 'European Data Protection Board (EU GDPR)' },
  { code: 'ICO', label: "Information Commissioner's Office (UK)" },
  { code: 'MeitY', label: 'Ministry of Electronics & IT (India DPDP Act)' },
  { code: 'OPC', label: 'Office of the Privacy Commissioner (Canada)' },
  { code: 'OAIC', label: 'Australian Information Commissioner (AU)' },
];
