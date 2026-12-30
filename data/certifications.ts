export interface Certification {
  title: string
  issuer: string
  code?: string
  badge?: string
  icon?: string
  description?: string
  href?: string
  isNew?: boolean
}

const expertBadge = '/static/images/certifications/microsoft-certified-expert.svg'
const associateBadge = '/static/images/certifications/microsoft-certified-associate.svg'

export const featuredCertifications: Certification[] = [
  {
    title: 'Agentic AI Business Solutions Architect',
    issuer: 'Microsoft Certified',
    code: 'AB-100',
    badge: expertBadge,
    description:
      'Planning, designing, and deploying AI-powered business solutions and agents with Dynamics 365, Copilot Studio, and Microsoft Foundry.',
    href: 'https://learn.microsoft.com/en-us/credentials/certifications/agentic-ai-business-solutions-architect/',
    isNew: true,
  },
  {
    title: 'Dynamics 365 Finance and Operations Apps Solution Architect',
    issuer: 'Microsoft Certified Expert',
    code: 'MB-700',
    badge: expertBadge,
    description:
      'Architecting Finance and Operations solutions, defining solution strategies, and managing implementations and testing.',
  },
]

export const certifications: Certification[] = [
  {
    title: 'Dynamics 365 Finance',
    issuer: 'Microsoft Certified Professional',
    code: 'MB-310',
    badge: associateBadge,
  },
  {
    title: 'Dynamics 365 Supply Chain Management',
    issuer: 'Microsoft Certified Professional',
    code: 'MB-330',
    badge: associateBadge,
  },
  {
    title: 'Dynamics 365 Core Finance and Operations',
    issuer: 'Microsoft Certified Professional',
    code: 'MB-300',
    icon: 'scroll',
  },
  {
    title: 'Dynamics 365 Financial Management',
    issuer: 'Microsoft Certified Professional',
    code: 'MB6-895',
    icon: 'scroll',
  },
  {
    title: 'Dynamics AX 2012 Financials and Dynamics AX Trade and Logistics',
    issuer: 'Microsoft Certified Professional',
    icon: 'scroll',
  },
  {
    title: 'Success by Design',
    issuer: 'FastTrack for D365',
    icon: 'rocket',
  },
  {
    title: 'Scrum Master',
    issuer: 'Scrum Alliance',
    icon: 'repeat-button',
  },
]
