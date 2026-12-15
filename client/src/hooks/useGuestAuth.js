import { useContext } from 'react'
import GuestAuthContext from '../context/GuestAuthContext.jsx'

export const useGuestAuth = () => {
  const ctx = useContext(GuestAuthContext)
  if (!ctx) {
    throw new Error('useGuestAuth must be used inside GuestAuthProvider')
  }
  return ctx
}

export default useGuestAuth
