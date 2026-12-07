import { PiecePage, pieceMetadata, pieceStaticParams } from '@/lib/piece-page'

type Props = { params: Promise<{ slug: string }> }

export const generateStaticParams = () => pieceStaticParams('card')

export async function generateMetadata({ params }: Props) {
  return pieceMetadata('card', (await params).slug)
}

export default async function Page({ params }: Props) {
  return <PiecePage kind="card" slug={(await params).slug} />
}
