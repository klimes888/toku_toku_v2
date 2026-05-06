'use client'

import { SelectInput, useField, useFormFields } from '@payloadcms/ui'
import type { SelectFieldClientComponent } from 'payload'
import { useEffect } from 'react'

import { buildFeatureTagValueOptions, FEATURE_TAG_VALUES, type FeatureTagType } from './options'

function toSiblingPath(path: string, siblingName: string): string {
  const segments = path.split('.')
  segments[segments.length - 1] = siblingName
  return segments.join('.')
}

const FeatureTagValueField: SelectFieldClientComponent = (props) => {
  const { field, path, readOnly } = props
  const { errorMessage, setValue, showError, value } = useField<string>({ path })
  const typePath = toSiblingPath(path, 'type')
  const selectedType = useFormFields(([fields]) => {
    const sibling = fields[typePath]
    return typeof sibling?.value === 'string' ? sibling.value : ''
  })
  const options = buildFeatureTagValueOptions(selectedType)

  useEffect(() => {
    if (!value) {
      return
    }

    if (!selectedType || !(selectedType in FEATURE_TAG_VALUES)) {
      setValue('')
      return
    }

    const allowedValues = FEATURE_TAG_VALUES[selectedType as FeatureTagType] as readonly string[]
    if (!allowedValues.includes(value)) {
      setValue('')
    }
  }, [selectedType, setValue, value])

  return (
    <SelectInput
      description={field.admin?.description}
      Error={showError && errorMessage ? <div className="field-error">{errorMessage}</div> : undefined}
      hasMany={false}
      isClearable
      label={field.label ?? field.name}
      name={path}
      onChange={(nextValue) => {
        if (typeof nextValue === 'string') {
          setValue(nextValue)
          return
        }

        if (
          nextValue &&
          typeof nextValue === 'object' &&
          'value' in nextValue &&
          typeof nextValue.value === 'string'
        ) {
          setValue(nextValue.value)
          return
        }

        setValue('')
      }}
      options={options}
      path={path}
      placeholder={selectedType ? 'Select a value' : 'Select type first'}
      readOnly={readOnly}
      required={field.required}
      showError={showError}
      value={typeof value === 'string' ? value : ''}
    />
  )
}

export default FeatureTagValueField
