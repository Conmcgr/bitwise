export interface FeedItem {
  title: string
  url: string
  description: string
  publishedAt: string
  source: string
}

export interface FeedSource {
  name: string
  url: string
  tags: string[]
  category: 'vc' | 'ai' | 'tech'
}

export const FEED_SOURCES: FeedSource[] = [
  // VC / Finance
  {
    name: 'TechCrunch',
    url: 'https://techcrunch.com/feed/',
    tags: ['startups', 'venture capital', 'technology', 'funding'],
    category: 'vc'
  },
  {
    name: 'Crunchbase News',
    url: 'https://news.crunchbase.com/feed/',
    tags: ['venture capital', 'startups', 'funding', 'investors'],
    category: 'vc'
  },
  // AI / Tech
  {
    name: 'MIT Technology Review',
    url: 'https://www.technologyreview.com/feed/',
    tags: ['artificial intelligence', 'technology', 'machine learning', 'research'],
    category: 'ai'
  },
  {
    name: 'Hacker News',
    url: 'https://news.ycombinator.com/rss',
    tags: ['technology', 'startups', 'programming', 'artificial intelligence'],
    category: 'tech'
  },
  {
    name: 'Ars Technica',
    url: 'https://feeds.arstechnica.com/arstechnica/index',
    tags: ['technology', 'artificial intelligence', 'science'],
    category: 'tech'
  },
  {
    name: 'ArXiv AI',
    url: 'http://export.arxiv.org/rss/cs.AI',
    tags: ['artificial intelligence', 'machine learning', 'research', 'deep learning'],
    category: 'ai'
  }
]

function stripHTML(html: string): string {
  return html
    .replace(/<[^>]+>/g, ' ')
    .replace(/&amp;/g, '&')
    .replace(/&lt;/g, '<')
    .replace(/&gt;/g, '>')
    .replace(/&quot;/g, '"')
    .replace(/&#39;/g, "'")
    .replace(/&nbsp;/g, ' ')
    .replace(/\s+/g, ' ')
    .trim()
}

function extractTag(xml: string, tag: string): string {
  const patterns = [
    new RegExp(`<${tag}[^>]*><!\\[CDATA\\[([\\s\\S]*?)\\]\\]><\\/${tag}>`, 'i'),
    new RegExp(`<${tag}[^>]*>([\\s\\S]*?)<\\/${tag}>`, 'i')
  ]
  for (const pattern of patterns) {
    const match = xml.match(pattern)
    if (match?.[1]) return match[1].trim()
  }
  return ''
}

function extractAtomLink(entry: string): string {
  const match = entry.match(/<link[^>]+href=["']([^"']+)["']/)
  return match?.[1] ?? ''
}

function parseAtom(xml: string, source: string): FeedItem[] {
  const items: FeedItem[] = []
  const matches = [...xml.matchAll(/<entry>([\s\S]*?)<\/entry>/g)]
  for (const m of matches.slice(0, 20)) {
    const entry = m[1]
    const title = stripHTML(extractTag(entry, 'title'))
    const url = extractAtomLink(entry) || extractTag(entry, 'id')
    const description = stripHTML(extractTag(entry, 'summary') || extractTag(entry, 'content'))
    const publishedAt = extractTag(entry, 'published') || extractTag(entry, 'updated') || new Date().toISOString()
    if (title && url) {
      items.push({ title, url, description: description.slice(0, 800), publishedAt, source })
    }
  }
  return items
}

function parseRSS(xml: string, source: string): FeedItem[] {
  const items: FeedItem[] = []
  const matches = [...xml.matchAll(/<item>([\s\S]*?)<\/item>/g)]
  for (const m of matches.slice(0, 20)) {
    const item = m[1]
    const title = stripHTML(extractTag(item, 'title'))
    const url = extractTag(item, 'link') || extractTag(item, 'guid')
    const description = stripHTML(extractTag(item, 'description') || extractTag(item, 'content:encoded'))
    const publishedAt = extractTag(item, 'pubDate') || new Date().toISOString()
    if (title && url) {
      items.push({
        title,
        url: url.replace(/^.*?(https?:\/\/)/, '$1'),
        description: description.slice(0, 800),
        publishedAt,
        source
      })
    }
  }
  return items
}

export async function fetchFeed(source: FeedSource): Promise<FeedItem[]> {
  const controller = new AbortController()
  const timeout = setTimeout(() => controller.abort(), 12000)

  try {
    const res = await fetch(source.url, {
      headers: { 'User-Agent': 'Bitwise Learning Platform/1.0 (RSS reader)' },
      signal: controller.signal
    })
    clearTimeout(timeout)

    if (!res.ok) throw new Error(`HTTP ${res.status}`)

    const xml = await res.text()
    const isAtom = xml.includes('<feed') && xml.includes('xmlns')
    return isAtom ? parseAtom(xml, source.name) : parseRSS(xml, source.name)
  } catch (err) {
    clearTimeout(timeout)
    console.error(`Failed to fetch feed ${source.name}:`, err)
    return []
  }
}

export function matchesTrack(
  articleTags: string[],
  trackTitle: string,
  trackDescription: string
): boolean {
  const trackText = `${trackTitle} ${trackDescription}`.toLowerCase()
  const keywords = articleTags.map(t => t.toLowerCase())

  // Check if any article tag keyword appears in the track text
  return keywords.some(kw =>
    kw.split(' ').every(word => word.length > 3 && trackText.includes(word))
  )
}
