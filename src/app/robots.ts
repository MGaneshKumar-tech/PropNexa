import { MetadataRoute } from 'next'

export default function robots(): MetadataRoute.Robots {
  const baseUrl = process.env.NEXT_PUBLIC_APP_URL || 'https://propnexa.com'

  return {
    rules: {
      userAgent: '*',
      allow: '/',
      disallow: ['/customer/', '/owner/', '/admin/', '/api/', '/login', '/register'],
    },
    sitemap: `${baseUrl}/sitemap.xml`,
  }
}
