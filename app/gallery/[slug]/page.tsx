import { PiecePage, pieceMetadata, pieceStaticParams } from '@/lib/piece-page'

type Props = { params: Promise<{ slug: string }> }

export const generateStaticParams = () => pieceStaticParams('watercolor')

export async function generateMetadata({ params }: Props) {
  return pieceMetadata('watercolor', (await params).slug)
}

export default async function Page({ params }: Props) {
  return <PiecePage kind="watercolor" slug={(await params).slug} />
}
