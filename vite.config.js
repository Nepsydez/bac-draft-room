import react from '@vitejs/plugin-react'
import { defineConfig } from 'vitest/config'

// The picture shown when someone shares a link needs the site's full address. Netlify
// gives it to every build: DEPLOY_PRIME_URL for a test site, URL for the public one.
const { CONTEXT, URL: site, DEPLOY_PRIME_URL } = process.env
process.env.VITE_SITE ??= (CONTEXT === 'production' ? site : DEPLOY_PRIME_URL) ?? ''

export default defineConfig({
  plugins: [react()],
  build: {
    rolldownOptions: {
      // React and Supabase go in files of their own. They rarely change, so phones that
      // have opened the site before don't download them again after an update.
      output: { codeSplitting: { groups: [
        { name: 'supabase', test: /node_modules[\\/]@supabase/, priority: 2 },
        { name: 'react', test: /node_modules[\\/](react|scheduler)/, priority: 1 },
      ] } },
    },
  },
  test: { include: ['tests/**/*.test.js'] },
})
