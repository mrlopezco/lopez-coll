export interface Certification {
  title: string
  issuer: string
  code?: string
  badge?: string
  icon?: string
  description?: string
  href?: string
  isNew?: boolean
  credentialNumber?: string
  earnedOn?: string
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
    href: 'https://learn.microsoft.com/api/credentials/share/en-ca/IgnacioLopezColl-6462/92B8ADFF3A59D6B?sharingId=F79FBDA4E06A4B5',
    isNew: true,
  },
  {
    title: 'Dynamics 365 Finance and Operations Apps Solution Architect',
    issuer: 'Microsoft Certified Expert',
    code: 'MB-700',
    badge: expertBadge,
    description:
      'Architecting Finance and Operations solutions, defining solution strategies, and managing implementations and testing.',
    href: 'https://learn.microsoft.com/api/credentials/share/en-ca/IgnacioLopezColl-6462/8618C5D937D540A7?sharingId=F79FBDA4E06A4B5',
  },
]

export const certifications: Certification[] = [
  {
    title: 'Dynamics 365 Finance',
    issuer: 'Microsoft Certified Professional',
    code: 'MB-310',
    badge: associateBadge,
    href: 'https://learn.microsoft.com/api/credentials/share/en-ca/IgnacioLopezColl-6462/EC68894E18E4D52E?sharingId=F79FBDA4E06A4B5',
  },
  {
    title: 'Dynamics 365 Supply Chain Management',
    issuer: 'Microsoft Certified Professional',
    code: 'MB-330',
    badge: associateBadge,
    href: 'https://learn.microsoft.com/api/credentials/share/en-ca/IgnacioLopezColl-6462/CC4B90FC2C3D3160?sharingId=F79FBDA4E06A4B5',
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
    title: 'Microsoft Dynamics AX 2012 R3 Trade and Logistics',
    issuer: 'Microsoft Specialist',
    icon: 'scroll',
    credentialNumber: '41664F-3CFDDA',
    earnedOn: 'February 18, 2016',
  },
  {
    title: 'Microsoft Dynamics AX 2012 R3 Financials',
    issuer: 'Microsoft Specialist',
    icon: 'scroll',
    credentialNumber: '6913S6-176C04',
    earnedOn: 'February 18, 2016',
  },
  {
    title: 'Microsoft Certified Professional',
    issuer: 'Microsoft',
    icon: 'scroll',
    credentialNumber: '62CA1D-5RF291',
    earnedOn: 'February 18, 2016',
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
