import type { Metadata } from 'next'
import './globals.css'
export const metadata: Metadata = {title:'The Gavel · Toastmasters Awards',description:'Club awards and weekly voting'}
export default function Layout({children}:{children:React.ReactNode}) {return <html lang="en"><body>{children}</body></html>}
