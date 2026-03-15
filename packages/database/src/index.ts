collections: Collections.map((collection) => {
  const shouldIgnore = IgonreTenantCollections.some(
    (c) => c.slug === collection.slug,
  )

  if (shouldIgnore) {
    return collection
  }

  return createTenantCollection(collection)
}),
