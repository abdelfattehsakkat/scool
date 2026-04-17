'use client'

import { useEffect, useState } from 'react'
import { TClass } from '@scool/shared'

export default function ClassesPage() {
  const [classes, setClasses] = useState<TClass[]>([])
  const [loading, setLoading] = useState(true)
  const [showForm, setShowForm] = useState(false)
  const [name, setName] = useState('')
  const [level, setLevel] = useState('')

  useEffect(() => {
    fetchClasses()
  }, [])

  async function fetchClasses() {
    const token = localStorage.getItem('token')
    const res = await fetch(`${process.env.NEXT_PUBLIC_API_URL}/admin/classes`, {
      headers: { Authorization: `Bearer ${token}` },
    })
    const json = await res.json()
    setClasses(json.data ?? [])
    setLoading(false)
  }

  async function handleCreate(e: React.FormEvent) {
    e.preventDefault()
    const token = localStorage.getItem('token')
    await fetch(`${process.env.NEXT_PUBLIC_API_URL}/admin/classes`, {
      method: 'POST',
      headers: { Authorization: `Bearer ${token}`, 'Content-Type': 'application/json' },
      body: JSON.stringify({ name, level }),
    })
    setShowForm(false)
    setName('')
    setLevel('')
    fetchClasses()
  }

  return (
    <div>
      <div className="flex justify-between items-center mb-6">
        <h2 className="text-2xl font-bold text-gray-800">Classes</h2>
        <button
          onClick={() => setShowForm(!showForm)}
          className="bg-primary-600 hover:bg-primary-700 text-white px-4 py-2 rounded-lg text-sm font-medium transition-colors"
        >
          + Nouvelle classe
        </button>
      </div>

      {showForm && (
        <form onSubmit={handleCreate} className="bg-white rounded-xl shadow-sm p-6 mb-6 border border-gray-100 space-y-4">
          <h3 className="font-semibold text-gray-800">Créer une classe</h3>
          <div className="grid grid-cols-2 gap-4">
            <div>
              <label className="block text-sm font-medium text-gray-700 mb-1">Nom</label>
              <input value={name} onChange={(e) => setName(e.target.value)} required placeholder="6ème A"
                className="w-full border border-gray-300 rounded-lg px-3 py-2 focus:outline-none focus:ring-2 focus:ring-primary-500" />
            </div>
            <div>
              <label className="block text-sm font-medium text-gray-700 mb-1">Niveau</label>
              <input value={level} onChange={(e) => setLevel(e.target.value)} required placeholder="6ème"
                className="w-full border border-gray-300 rounded-lg px-3 py-2 focus:outline-none focus:ring-2 focus:ring-primary-500" />
            </div>
          </div>
          <div className="flex gap-3">
            <button type="submit" className="bg-primary-600 text-white px-4 py-2 rounded-lg text-sm font-medium">Créer</button>
            <button type="button" onClick={() => setShowForm(false)} className="text-gray-500 px-4 py-2 rounded-lg text-sm">Annuler</button>
          </div>
        </form>
      )}

      {loading ? (
        <p className="text-gray-500">Chargement…</p>
      ) : classes.length === 0 ? (
        <p className="text-gray-500">Aucune classe pour le moment.</p>
      ) : (
        <div className="bg-white rounded-xl shadow-sm border border-gray-100 overflow-hidden">
          <table className="w-full">
            <thead className="bg-gray-50 border-b border-gray-100">
              <tr>
                <th className="text-left px-6 py-3 text-sm font-medium text-gray-500">Nom</th>
                <th className="text-left px-6 py-3 text-sm font-medium text-gray-500">Niveau</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-gray-50">
              {classes.map((cls) => (
                <tr key={cls.id} className="hover:bg-gray-50">
                  <td className="px-6 py-4 font-medium text-gray-800">{cls.name}</td>
                  <td className="px-6 py-4 text-gray-600">{cls.level}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}
    </div>
  )
}
