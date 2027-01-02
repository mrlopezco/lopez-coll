import Image from '@/components/Image'
import Link from '@/components/Link'
import Twemoji from '@/components/Twemoji'
import { certifications, featuredCertifications, type Certification } from '@/data/certifications'

function Badge({ cert, size }: { cert: Certification; size: number }) {
  if (cert.badge) {
    return (
      <Image src={cert.badge} alt="" width={size} height={size} className="shrink-0" unoptimized />
    )
  }
  return (
    <span
      aria-hidden="true"
      className="flex shrink-0 items-center justify-center rounded-full bg-gray-100 dark:bg-gray-800"
      style={{ width: size, height: size }}
    >
      <Twemoji emoji={cert.icon ?? 'scroll'} />
    </span>
  )
}

function Meta({ cert }: { cert: Certification }) {
  return (
    <div className="space-y-0.5">
      <p className="text-sm text-gray-500 dark:text-gray-400">
        {cert.issuer}
        {cert.code && (
          <>
            {' · '}
            <span className="font-medium whitespace-nowrap text-gray-700 dark:text-gray-300">
              {cert.code}
            </span>
          </>
        )}
      </p>
      {cert.credentialNumber && (
        <p className="text-sm text-gray-500 dark:text-gray-400">
          Certification number:{' '}
          <span className="font-medium whitespace-nowrap text-gray-700 dark:text-gray-300">
            {cert.credentialNumber}
          </span>
        </p>
      )}
      {cert.earnedOn && (
        <p className="text-sm text-gray-500 dark:text-gray-400">Earned on: {cert.earnedOn}</p>
      )}
    </div>
  )
}

function CredentialLink({ cert }: { cert: Certification }) {
  if (!cert.href) {
    return null
  }

  return (
    <Link
      href={cert.href}
      className="text-primary-600 hover:text-primary-500 dark:text-primary-500 dark:hover:text-primary-700 inline-block text-sm font-medium transition-colors"
      aria-label={`${cert.title} on Microsoft Learn`}
    >
      View on Microsoft Learn &rarr;
    </Link>
  )
}

export default function Certifications() {
  return (
    <div className="space-y-6">
      <ul className="grid gap-6 md:grid-cols-2">
        {featuredCertifications.map((cert) => (
          <li
            key={cert.title}
            className="shadow-nextjs dark:shadow-nextjs-dark flex flex-col gap-4 rounded-md p-6 sm:flex-row sm:items-start"
          >
            <Badge cert={cert} size={80} />
            <div className="space-y-2">
              <div className="flex flex-wrap items-center gap-2">
                <Meta cert={cert} />
                {cert.isNew && (
                  <span className="bg-primary-600 rounded-full px-2 py-0.5 text-xs font-semibold text-white">
                    New
                  </span>
                )}
              </div>
              <h3 className="text-lg leading-6 font-bold text-gray-900 dark:text-gray-100">
                {cert.title}
              </h3>
              <p className="text-gray-600 dark:text-gray-400">{cert.description}</p>
              <CredentialLink cert={cert} />
            </div>
          </li>
        ))}
      </ul>
      <ul className="grid gap-4 md:grid-cols-2 xl:grid-cols-3">
        {certifications.map((cert) => (
          <li
            key={cert.title}
            className="flex items-start gap-4 rounded-md border border-gray-200 p-4 dark:border-gray-700"
          >
            <Badge cert={cert} size={44} />
            <div className="space-y-1">
              <h3 className="leading-6 font-semibold text-gray-900 dark:text-gray-100">
                {cert.title}
              </h3>
              <Meta cert={cert} />
              <CredentialLink cert={cert} />
            </div>
          </li>
        ))}
      </ul>
    </div>
  )
}
