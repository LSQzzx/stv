import { OWNER_AVATAR } from '@/entities/profile'
import { MomentsAvatar } from '@/features/view-stories'
import { getCopy, type Locale } from '@/shared/i18n'

export function HomeAvatar({ locale }: { locale: Locale }) {
  return <MomentsAvatar avatar={OWNER_AVATAR} name={getCopy(locale).intro.name} locale={locale} />
}
