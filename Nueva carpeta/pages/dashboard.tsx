import React, { useEffect, useState } from 'react'
import { useRouter } from 'next/router'
import { SlotMachine } from '../components/SlotMachine'

type User = { id: string; name: string; intents: number }

const Dashboard: React.FC = () => {
  const [user, setUser] = useState<User | null>(null)
  const [reels, setReels] = useState<string[]>(['7','BAR','🍒'])
  const [finalReels, setFinalReels] = useState<string[] | undefined>(undefined)
  const [spinning, setSpinning] = useState(false)
  const [resultText, setResultText] = useState<string>('')

  const router = useRouter()

  useEffect(() => {
    fetch('/api/auth/me')
      .then((r) => r.json())
      .then((u) => {
        if (u && (u as any).name) {
          setUser(u as User)
        } else {
          router.push('/') // redirect si no está autenticado
        }
      })
      .catch(() => router.push('/'))
  }, [])

  const spin = async () => {
    if (!user) return
    setSpinning(true)
    setResultText('')
    const res = await fetch('/api/spin', { method: 'POST' })
    const data = await res.json()
    setReels(data.reels || reels)
    setFinalReels(data.reels || undefined)
    if (data.prizeName) {
      setResultText(`GANASTE: ${data.prizeName}`)
    } else {
      setResultText('INTÉNTALO DE NUEVO')
    }
    setSpinning(false)
  }

  if (!user) return null

  return (
    <div className="min-h-screen bg-gradient-to-b from-gray-900 to-black text-white p-6">
      <div className="max-w-5xl mx-auto">
        <h1 className="text-4xl font-extrabold mb-6">Bienvenido, {user.name}</h1>
        <div className="grid md:grid-cols-2 gap-6">
          <div className="bg-black/50 rounded-xl p-6 shadow-lg">
            <SlotMachine reels={reels} final={finalReels} spinning={spinning} onSpin={spin} resultText={resultText} />
          </div>
          <div className="bg-black/50 rounded-xl p-6 shadow-lg">
            <h2 className="text-2xl font-semibold mb-2">Historial (resumen)</h2>
            <p className="text-sm">Historial de spins y premios ganados se almacenará y mostrará aquí en la versión completa.</p>
          </div>
        </div>
      </div>
    </div>
  )
}

export default Dashboard
