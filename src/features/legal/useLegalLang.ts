import { useSearchParams } from 'react-router-dom'
import { parseLegalLang, type LegalLang } from './legalConfig'

export function useLegalLang(): [LegalLang, (lang: LegalLang) => void] {
  const [searchParams, setSearchParams] = useSearchParams()
  const lang = parseLegalLang(searchParams.get('lang'))

  const setLang = (next: LegalLang) => {
    const updated = new URLSearchParams(searchParams)
    updated.set('lang', next)
    setSearchParams(updated, { replace: true })
  }

  return [lang, setLang]
}
