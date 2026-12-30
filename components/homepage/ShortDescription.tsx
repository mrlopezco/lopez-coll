import Link from '../Link'

const linkClass =
  'text-primary-500 hover:text-primary-600 dark:text-primary-500 dark:hover:text-primary-700 transition-all duration-300'

const ShortDescription = () => {
  return (
    <div className="mt-4 mb-6 space-y-4">
      <p>
        I've worked with Microsoft Dynamics for 10 years. Today I lead up to 5 project teams with up
        to 30 people and design Dynamics 365 Finance & Operations solutions across finance, supply
        chain, and manufacturing.
      </p>
      <p>
        I'm also piloting an AI-centric implementation methodology, and I write here about the
        topics I work on.
      </p>
      <p>
        Take a look at my{' '}
        <Link href="/projects" className={linkClass}>
          projects
        </Link>{' '}
        and{' '}
        <span className="whitespace-nowrap">
          <Link href="/about#certifications" className={linkClass}>
            certifications
          </Link>
          ,
        </span>{' '}
        or download my CV.
      </p>
    </div>
  )
}

export default ShortDescription
