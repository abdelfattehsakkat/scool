export default function HomePage() {
  return (
    <main className="min-h-screen bg-gray-50 flex items-center justify-center">
      <div className="text-center">
        <h1 className="text-4xl font-bold text-primary-600 mb-4">Scool</h1>
        <p className="text-gray-600 mb-8">Plateforme de gestion scolaire multi-tenant</p>
        <a
          href="/login"
          className="bg-primary-600 hover:bg-primary-700 text-white font-semibold px-6 py-3 rounded-lg transition-colors"
        >
          Se connecter
        </a>
      </div>
    </main>
  )
}
