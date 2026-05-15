import type { Metadata, Viewport } from "next"
import { Inter } from "next/font/google"
import { Analytics } from "@vercel/analytics/next"
import StoreProvider from "./StoreProvider"
import ReactQueryProvider from "./ReactQueryProvider"
import AuthBootstrap from "./AuthBootstrap"
import { ThemeProvider } from "@/components/theme-provider"
import { RouteAccessBoundary } from "@/components/route-access-boundary"
import { GlobalLoader } from "@/components/app-loader"
import { Toaster } from "@/components/ui/sonner"
import "./globals.css"

const inter = Inter({
  subsets: ["latin"],
  variable: "--font-inter",
})

export const metadata: Metadata = {
  title: "Irressitables | Where Businesses Meet Capital",
  description:
    "A premium platform connecting investment-ready businesses with investors. Discover opportunities, track portfolios, and manage deal flow.",
  generator: "v0.app",
  icons: {
    icon: [
      {
        url: "/icon-light-32x32.png",
        media: "(prefers-color-scheme: light)",
      },
      {
        url: "/icon-dark-32x32.png",
        media: "(prefers-color-scheme: dark)",
      },
      {
        url: "/icon.svg",
        type: "image/svg+xml",
      },
    ],
    apple: "/apple-icon.png",
  },
}

export const viewport: Viewport = {
  themeColor: "#0A0F1E",
  width: "device-width",
  initialScale: 1,
}

export default function RootLayout({
  children,
}: Readonly<{
  children: React.ReactNode
}>) {
  return (
    <html lang="en" className="bg-background" suppressHydrationWarning>
      <body className={`${inter.variable} font-sans antialiased`}>
        <ReactQueryProvider>
          <StoreProvider>
            <AuthBootstrap />
            <ThemeProvider
              attribute="class"
              storageKey="irressitables-theme"
              defaultTheme="light"
              enableSystem={false}
              disableTransitionOnChange
            >
              <GlobalLoader />
              <RouteAccessBoundary>{children}</RouteAccessBoundary>
              <Toaster richColors closeButton position="top-right" />
            </ThemeProvider>
          </StoreProvider>
        </ReactQueryProvider>
        {process.env.NODE_ENV === "production" && <Analytics />}
      </body>
    </html>
  )
}
