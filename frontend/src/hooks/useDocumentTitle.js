import { useEffect } from 'react'

export default function useDocumentTitle(title) {
  useEffect(() => {
    document.title = title ? `${title} | UniEvents` : 'UniEvents — Campus Event Portal'
  }, [title])
}
