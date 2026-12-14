'use client'

import Head from 'next/head'
import { APP_NAME, APP_DESCRIPTION, SEO } from '@/lib/config/config'

export default function SEOHead({
  title = `${APP_NAME} | Welcome`,
  path = '/',
  description = APP_DESCRIPTION,
}: {
  title?: string
  path?: string
  description?: string
}) {
  const url = `${SEO.siteUrl}${path}`

  return (
    <Head>
      <title>{title}</title>
      <meta name="description" content={description} />
      <meta name="viewport" content="width=device-width, initial-scale=1" />
      <meta name="robots" content="index, follow" />
      <meta name="author" content={SEO.author} />
      <meta name="keywords" content={SEO.keywords} />

      {/* Open Graph */}
      <meta property="og:type" content="website" />
      <meta property="og:title" content={title} />
      <meta property="og:description" content={description} />
      <meta property="og:url" content={url} />
      <meta property="og:image" content={SEO.ogImage} />

      {/* FaXTwitter Card */}
      <meta name="twitter:card" content="summary_large_image" />
      <meta name="twitter:title" content={title} />
      <meta name="twitter:description" content={description} />
      <meta name="twitter:image" content={SEO.ogImage} />

      {/* Favicon */}
      <link rel="icon" href="/icons/favicon.svg" type="image/svg+xml" />
      <link rel="icon" href="/icons/favicon-32x32.png" sizes="32x32" type="image/png" />
      <link rel="icon" href="/icons/favicon-16x16.png" sizes="16x16" type="image/png" />
      <link rel="apple-touch-icon" href="/icons/apple-touch-icon.png" sizes="180x180" />
      <link rel="canonical" href={url} />
    </Head>
  )
}
