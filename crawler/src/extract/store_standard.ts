const storeStandard = {
  store: {
    store_id: "store.json/store.store_id",
    store_name: "store.json/store.store_name",
    address: "tabelog.store.json/store_page.address",
    latitude: "tabelog.store.json/store_page.latitude",
    longitude: "tabelog.store.json/store_page.longitude",
    price_range: "tabelog.store.json/store_page.price_range",
    telephone: "tabelog.store.json/store_page.telephone",
    aggregate_rating: "tabelog.store.json/store_page.aggregate_rating",
    tabelog_store_id: "tabelog.store.json/store_page.tabelog_store_id",
    opened_date: "tabelog.store.json/store_page.opened_date",
    description: "tabelog.store.json/store_page.descript",
    sub_description: "tabelog.store.json/store_page.sub_descript",
    instagram: "tabelog.store.json/store_page.insta",
    genres: "tabelog.store.json/store_page.genre",
    payment_methods: "tabelog.store.json/store_page.payment",
    tags: "tabelog.store.json/store_page.tags",
    opening_hours: "tabelog.store.json/store_page.opening_hours_raw",
    store_operational: "tabelog.store.json/store_page.store_operational",
    ratings: "tabelog.ratings.json/ratings_page.rating",
    budget_distribution: "tabelog.ratings.json/ratings_page.budget_distribution",
    assessment_distribution: "tabelog.ratings.json/ratings_page.assessment_distribution",
    seats: "tabelog.table.json/seats"
  },
  menu: [
    {
      type: "tabelog.menu.json/menu_pages.party_menu|tabelog.menu.json/menu_pages.menu|tabelog.menu.json/menu_pages.drink_menu",
      title: "tabelog.menu.json/menu_pages.menu.title",
      group: "tabelog.menu.json/menu_pages.menu.group",
      group_description: "tabelog.menu.json/menu_pages.menu.group_desc",
      description: "tabelog.menu.json/menu_pages.menu.descript",
      price: "tabelog.menu.json/menu_pages.menu.price",
      including_tax: "tabelog.menu.json/menu_pages.menu.including_tax",
      is_signature: "tabelog.menu.json/menu_pages.menu.is_signature",
      image_url: "tabelog.menu.json/menu_pages.menu.image_url"
    }
  ],
  comments: [
    {
      review_id: "reviews.json/reviews.review_id",
      title: "reviews.json/reviews.title",
      comment: "reviews.json/reviews.comment",
      visit_date: "reviews.json/reviews.visit_date",
      rating: "reviews.json/reviews.rating",
      meal_type: "reviews.json/reviews.meal_type",
      price_range: "reviews.json/reviews.price_range",
      price_people: "reviews.json/reviews.price_people",
      user_name: "reviews.json/reviews.user_name",
      user_profile_url: "reviews.json/reviews.user_profile_url",
      detail_url: "reviews.json/reviews.detail_url"
    }
  ]
};
