'use client'

import {
  Button,
  Card,
  ConfirmationModal,
  toast,
  useModal,
} from '@payloadcms/ui'
import { useState } from 'react'

const modalSlug = 'seed-data-confirmation'

export default function SeedAdminAction() {
  const { closeModal, openModal } = useModal() as {
    closeModal?: (slug?: string) => void
    openModal: (slug?: string) => void
  }
  const [isSubmitting, setIsSubmitting] = useState(false)

  const handleConfirm = async () => {
    if (isSubmitting) return

    setIsSubmitting(true)

    try {
      const response = await fetch('/admin/seed', {
        method: 'POST',
        credentials: 'include',
      })

      if (!response.ok) {
        const message = await response.text()
        throw new Error(message || 'Seed 실행에 실패했습니다.')
      }

      toast.success('Seed 작업을 시작했습니다.')
      closeModal?.(modalSlug)
    } catch (error) {
      const message =
        error instanceof Error
          ? error.message
          : 'Seed 실행 중 오류가 발생했습니다.'
      toast.error(message)
    } finally {
      setIsSubmitting(false)
    }
  }

  return (
    <>
      <div
        style={{
          marginBottom: 'var(--base)',
        }}
      >
        <Card
          title="Seed Data"
          actions={
            <Button
              buttonStyle="primary"
              disabled={isSubmitting}
              onClick={() => openModal(modalSlug)}
              size="large"
            >
              {isSubmitting ? '실행 중...' : 'Seed 실행'}
            </Button>
          }
        />

        <div
          style={{
            color: 'var(--theme-elevation-600)',
            fontSize: '0.875rem',
            lineHeight: 1.6,
            marginTop: '0.75rem',
          }}
        >
          저장된 seed 데이터를 삽입합니다. 실행 후 작업은 서버에서 비동기로
          진행됩니다.
        </div>
      </div>

      <ConfirmationModal
        body="정말로 seed 데이터를 삽입할까요? 이미 데이터가 있는 환경에서는 중복 데이터가 생길 수 있습니다."
        cancelLabel="취소"
        confirmLabel="실행"
        confirmingLabel="실행 중..."
        heading="Seed 데이터를 실행할까요?"
        modalSlug={modalSlug}
        onConfirm={handleConfirm}
      />
    </>
  )
}
