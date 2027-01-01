import { blogLocalePath } from '@stv/i18n'
import { getCopy, type Locale } from '@/shared/i18n'
import { QuietLink, Section } from '@/shared/ui/section'

const SELECTED = [
  { id: 'arion', name: 'Arion' },
  { id: 'hello-dify', name: 'Hello Dify' },
  { id: 'opentrip', name: 'OpenTrip' }
] as const

export function Projects({ locale }: { locale: Locale }) {
  const { projects } = getCopy(locale)
  const href = blogLocalePath(locale, '/projects/')
  return (
    <Section
      id="projects"
      title={projects.title}
      action={<QuietLink href={href}>{projects.all}</QuietLink>}
    >
      <ul>
        {SELECTED.map(({ id, name }) => (
          <li key={id}>
            <a href={`${href}#${id}`} className="list-row block">
              <span className="block font-medium" lang="en">{name}</span>
              <span className="block text-sm text-pretty text-muted-foreground">
                {projects.summaries[id]}
              </span>
            </a>
          </li>
        ))}
      </ul>
    </Section>
  )
}
