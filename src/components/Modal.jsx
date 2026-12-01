import { useEffect, useRef } from 'react'

export default function Modal({ label, onClose, dismissible = true, className = '', children }) {
  const dialogRef = useRef(null)

  useEffect(() => {
    const dialog = dialogRef.current
    dialog.showModal()
    return () => dialog.close()
  }, [])

  return (
    <dialog
      ref={dialogRef}
      aria-label={label}
      className={`app-dialog ${className}`}
      onCancel={(event) => {
        event.preventDefault()
        if (dismissible) onClose()
      }}
    >
      {children}
    </dialog>
  )
}
