'use client'

import { useEffect, useState } from 'react'
import { TPayment } from '@scool/shared'

const STATUS_LABELS: Record<string, string> = {
  PENDING: 'En attente',
  VALIDATED: 'Validé',
  REJECTED: 'Rejeté',
}

const STATUS_COLORS: Record<string, string> = {
  PENDING: 'bg-yellow-100 text-yellow-800',
  VALIDATED: 'bg-green-100 text-green-800',
  REJECTED: 'bg-red-100 text-red-800',
}

export default function PaymentsPage() {
  const [payments, setPayments] = useState<TPayment[]>([])
  const [loading, setLoading] = useState(true)
  const [trimester, setTrimester] = useState<string>('1')

  useEffect(() => {
    fetchPayments()
  }, [trimester])

  async function fetchPayments() {
    setLoading(true)
    const token = localStorage.getItem('token')
    const res = await fetch(`${process.env.NEXT_PUBLIC_API_URL}/admin/payments?trimester=${trimester}`, {
      headers: { Authorization: `Bearer ${token}` },
    })
    const json = await res.json()
    setPayments(json.data ?? [])
    setLoading(false)
  }

  async function handleValidate(id: string) {
    const token = localStorage.getItem('token')
    await fetch(`${process.env.NEXT_PUBLIC_API_URL}/admin/payments/${id}/validate`, {
      method: 'PATCH',
      headers: { Authorization: `Bearer ${token}` },
    })
    fetchPayments()
  }

  return (
    <div>
      <div className="flex justify-between items-center mb-6">
        <h2 className="text-2xl font-bold text-gray-800">Paiements</h2>
        <select
          value={trimester}
          onChange={(e) => setTrimester(e.target.value)}
          className="border border-gray-300 rounded-lg px-3 py-2 text-sm focus:outline-none focus:ring-2 focus:ring-primary-500"
        >
          <option value="1">Trimestre 1</option>
          <option value="2">Trimestre 2</option>
          <option value="3">Trimestre 3</option>
        </select>
      </div>

      {loading ? (
        <p className="text-gray-500">Chargement…</p>
      ) : payments.length === 0 ? (
        <p className="text-gray-500">Aucun paiement pour ce trimestre.</p>
      ) : (
        <div className="bg-white rounded-xl shadow-sm border border-gray-100 overflow-hidden">
          <table className="w-full">
            <thead className="bg-gray-50 border-b border-gray-100">
              <tr>
                <th className="text-left px-6 py-3 text-sm font-medium text-gray-500">Élève ID</th>
                <th className="text-left px-6 py-3 text-sm font-medium text-gray-500">Montant</th>
                <th className="text-left px-6 py-3 text-sm font-medium text-gray-500">Statut</th>
                <th className="text-left px-6 py-3 text-sm font-medium text-gray-500">Action</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-gray-50">
              {payments.map((p) => (
                <tr key={p.id} className="hover:bg-gray-50">
                  <td className="px-6 py-4 text-gray-800 font-mono text-sm">{p.studentId}</td>
                  <td className="px-6 py-4 text-gray-800">{p.amount} €</td>
                  <td className="px-6 py-4">
                    <span className={`px-2 py-1 rounded-full text-xs font-medium ${STATUS_COLORS[p.status]}`}>
                      {STATUS_LABELS[p.status]}
                    </span>
                  </td>
                  <td className="px-6 py-4">
                    {p.status === 'PENDING' && (
                      <button
                        onClick={() => handleValidate(p.id)}
                        className="text-primary-600 hover:text-primary-700 text-sm font-medium"
                      >
                        Valider
                      </button>
                    )}
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}
    </div>
  )
}
