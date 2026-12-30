import Twemoji from '@/components/Twemoji'
import { experiences } from '@/data/aboutData'

export default function CareerTimeline() {
  return (
    <ol className="ml-2 border-l border-gray-300 dark:border-gray-700">
      {experiences.map((exp) => (
        <li key={`${exp.org}-${exp.start}`} className="relative pb-8 pl-6 last:pb-0">
          <span
            aria-hidden="true"
            className="bg-primary-500 dark:ring-dark absolute top-1.5 -left-[7px] size-3.5 rounded-full ring-4 ring-white"
          />
          <p className="text-sm text-gray-500 tabular-nums dark:text-gray-400">
            {exp.start} – {exp.end}
          </p>
          <div className="flex flex-col gap-1 sm:flex-row sm:items-baseline sm:justify-between sm:gap-4">
            <h3 className="text-lg leading-7 font-semibold text-gray-900 dark:text-white">
              {exp.title}
            </h3>
            <p className="flex shrink-0 items-center gap-2 text-sm text-gray-500 dark:text-gray-400">
              <Twemoji emoji={`${exp.country}-flag`} />
              {exp.workplace}
            </p>
          </div>
          <p className="text-sm font-medium text-gray-700 dark:text-gray-300">{exp.org}</p>
          <ul className="mt-2 list-disc space-y-1 pl-5 text-gray-600 dark:text-gray-400">
            {exp.highlights.map((highlight) => (
              <li key={highlight}>{highlight}</li>
            ))}
          </ul>
        </li>
      ))}
    </ol>
  )
}
