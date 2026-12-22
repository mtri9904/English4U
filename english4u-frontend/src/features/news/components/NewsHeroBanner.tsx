import { NewsCard, type NewsCardProps } from './NewsCard'

export function NewsHeroBanner(props: NewsCardProps) {
    return <NewsCard {...props} featured />
}
