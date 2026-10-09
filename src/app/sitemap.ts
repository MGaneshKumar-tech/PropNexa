import { MetadataRoute } from 'next'

export default function sitemap(): MetadataRoute.Sitemap {
  const baseUrl = process.env.NEXT_PUBLIC_APP_URL || 'https://propnexa.com'

  const routes = [
    '',
    '/explore',
    '/verification-process',
    '/how-it-works',
    '/faq',
    '/about',
    '/privacy',
    '/terms',
    '/login',
    '/register',
    '/property/prop-1',
    '/property/prop-2',
  ]

  return routes.map((route) => ({
    url: `${baseUrl}${route}`,
    lastModified: new Date(),
    changeFrequency: 'daily',
    priority: route === '' ? 1.0 : 0.8,
  }))
}
