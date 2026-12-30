import type { ReactNode } from 'react'
import type { Authors } from 'contentlayer/generated'
import SocialIcon from '@/components/social-icons'
import Image from '@/components/Image'
import Link from '@/components/Link'
import Twemoji from '@/components/Twemoji'
import DownloadCVButton from '@/components/DownloadCVButton'
import CareerTimeline from '@/components/author/CareerTimeline'
import Certifications from '@/components/author/Certifications'
import { education, expertise, languages, profile, skills, story } from '@/data/aboutData'

interface Props {
  content: Omit<Authors, '_id' | '_raw' | 'body'>
}

function Section({ id, title, children }: { id: string; title: string; children: ReactNode }) {
  return (
    <section id={id} aria-labelledby={`${id}-title`} className="py-10">
      <h2
        id={`${id}-title`}
        className="mb-6 text-2xl leading-8 font-bold tracking-tight text-gray-900 sm:text-3xl sm:leading-10 dark:text-gray-100"
      >
        {title}
      </h2>
      {children}
    </section>
  )
}

export default function AuthorLayout({ content }: Props) {
  const { name, avatar, email, linkedin, github, xing } = content

  return (
    <div className="divide-y divide-gray-200 dark:divide-gray-700">
      <header className="flex flex-col items-center gap-8 pt-8 pb-10 text-center md:flex-row md:text-left">
        {avatar && (
          <Image
            src={avatar}
            alt={name}
            width={176}
            height={176}
            preload
            className="size-44 shrink-0 rounded-full object-cover"
          />
        )}
        <div className="space-y-3">
          <h1 className="text-3xl leading-9 font-extrabold tracking-tight text-gray-900 sm:text-4xl sm:leading-10 md:text-5xl md:leading-14 dark:text-gray-100">
            {name}
          </h1>
          <div className="flex flex-col gap-1 text-gray-600 sm:flex-row sm:flex-wrap sm:justify-center sm:gap-x-4 md:justify-start dark:text-gray-400">
            <p className="text-primary-600 dark:text-primary-500 font-semibold">{profile.title}</p>
            <p className="flex items-center justify-center gap-1.5">
              <Twemoji emoji="round-pushpin" size="" />
              {profile.location}
            </p>
          </div>
          <p className="max-w-2xl text-lg leading-7 text-gray-600 dark:text-gray-400">
            {profile.intro}
          </p>
          <div className="flex flex-wrap items-center justify-center gap-x-6 gap-y-4 pt-3 md:justify-start">
            <div className="flex flex-wrap items-center justify-center gap-3">
              <DownloadCVButton href={profile.cvHref} text="Download CV" />
              <Link
                href="/projects"
                className="hover:border-primary-500 hover:text-primary-600 dark:hover:border-primary-500 dark:hover:text-primary-500 inline-flex items-center rounded-lg border border-gray-300 px-4 py-2 text-sm leading-5 font-medium text-gray-700 transition-colors dark:border-gray-600 dark:text-gray-200"
              >
                View projects
              </Link>
            </div>
            <div className="flex items-center gap-3 [&_svg:not([fill])]:fill-current">
              <SocialIcon kind="linkedin" href={linkedin} />
              <SocialIcon kind="github" href={github} />
              <SocialIcon kind="xing" href={xing} />
              <SocialIcon kind="mail" href={`mailto:${email}`} />
            </div>
          </div>
        </div>
      </header>

      <Section id="story" title="My story">
        <div className="max-w-3xl space-y-4 text-lg leading-8 text-gray-600 dark:text-gray-400">
          {story.map((paragraph) => (
            <p key={paragraph}>{paragraph}</p>
          ))}
        </div>
      </Section>

      <Section id="expertise" title="What I do">
        <div className="grid gap-6 md:grid-cols-2">
          {expertise.map((area) => (
            <div key={area.title} className="shadow-nextjs dark:shadow-nextjs-dark rounded-md p-6">
              <Twemoji emoji={area.icon} size="twa-2x" />
              <h3 className="mt-4 mb-2 text-xl leading-7 font-bold text-gray-900 dark:text-gray-100">
                {area.title}
              </h3>
              <p className="leading-7 text-gray-600 dark:text-gray-400">{area.description}</p>
            </div>
          ))}
        </div>
      </Section>

      <Section id="skills" title="Skills">
        <dl className="space-y-4">
          {skills.map((group) => (
            <div key={group.category} className="grid gap-2 sm:grid-cols-[12rem_1fr] sm:gap-4">
              <dt className="font-semibold text-gray-900 sm:pt-1 dark:text-gray-100">
                {group.category}
              </dt>
              <dd>
                <ul className="flex flex-wrap gap-2">
                  {group.items.map((item) => (
                    <li
                      key={item}
                      className="rounded-full bg-gray-100 px-3 py-1 text-sm text-gray-700 dark:bg-gray-800 dark:text-gray-300"
                    >
                      {item}
                    </li>
                  ))}
                </ul>
              </dd>
            </div>
          ))}
        </dl>
      </Section>

      <Section id="certifications" title="Certifications">
        <Certifications />
      </Section>

      <Section id="career" title="My career">
        <CareerTimeline />
      </Section>

      <Section id="education" title="Education and languages">
        <div className="grid gap-6 md:grid-cols-2">
          <div className="flex items-start gap-4">
            <Twemoji emoji="graduation-cap" size="twa-2x" className="shrink-0" />
            <div>
              <h3 className="font-semibold text-gray-900 dark:text-gray-100">{education.degree}</h3>
              <p className="text-gray-600 dark:text-gray-400">{education.school}</p>
            </div>
          </div>
          <div className="flex items-start gap-4">
            <Twemoji emoji="speech-balloon" size="twa-2x" className="shrink-0" />
            <div>
              <h3 className="font-semibold text-gray-900 dark:text-gray-100">Languages</h3>
              <p className="text-gray-600 dark:text-gray-400">{languages.join(', ')}</p>
            </div>
          </div>
        </div>
      </Section>
    </div>
  )
}
