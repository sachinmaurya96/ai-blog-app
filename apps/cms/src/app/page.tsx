import { redirect } from 'next/navigation'

// The starter renders the dashboard at "/"; this project keeps it at /outstatic.
export default function Home() {
  redirect('/outstatic')
}
