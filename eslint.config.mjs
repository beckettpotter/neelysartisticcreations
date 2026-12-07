import next from 'eslint-config-next'

const config = [
  ...next,
  { ignores: ['docs/**', '.next/**', 'node_modules/**', 'supabase/**', 'public/**'] },
]

export default config
