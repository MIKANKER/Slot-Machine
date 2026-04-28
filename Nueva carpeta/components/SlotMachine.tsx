import React from 'react'

type SlotMachineProps = {
  reels: string[]
  spinning: boolean
  onSpin: () => void
  final?: string[]
  resultText?: string
}

// SlotMachine UI re-styled to neon casino look inspired by the reference image
export const SlotMachine: React.FC<SlotMachineProps> = ({ reels, spinning, onSpin, final, resultText }) => {
  const display = final ?? reels
  return (
    <div className="slot-neon-shell p-4 rounded-lg w-full max-w-3xl mx-auto">
      {/* Paytable (minimal) */}
      <div className="paytable mb-3 hidden md:grid grid-cols-3 gap-2 text-sm">
        <div className="paytable-cell">x3 on payline</div>
        <div className="paytable-cell">x3 in any position</div>
        <div className="paytable-cell">Any BAR</div>
      </div>

      {/* Reels */}
      <div className="reels-frame flex justify-center items-center p-4 rounded-md mb-3">
        {[0, 1, 2].map((i) => (
          <div key={i} className="neon-reel flex items-center justify-center">
            <span className="text-4xl font-bold select-none">{display[i] ?? '🎰'}</span>
          </div>
        ))}
      </div>

      {/* Controls */}
      <div className="flex justify-center">
        <button
          onClick={onSpin}
          className="spin-btn px-6 py-3 rounded bg-gradient-to-br from-violet-500 to-purple-600 text-white font-semibold shadow hover:from-violet-600 hover:to-purple-700"
          disabled={spinning}
        >
          {spinning ? 'Girando...' : 'Girar'}
        </button>
      </div>
      {resultText && <div className="mt-2 text-center text-lg font-semibold">{resultText}</div>}
    </div>
  )
}
