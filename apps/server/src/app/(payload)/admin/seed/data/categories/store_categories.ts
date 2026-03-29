import { buildStoreCategories } from "."

export const STORE_CATEGORY_SOURCE = `
1. restaurant
  1.1. casual_restaurant
  1.2. family_restaurant
  1.3. fine_dining
  1.4. specialty_restaurant

2. izakaya
  2.1. izakaya_general
  2.2. tachinomi (立ち飲み)
  2.3. kakuuchi (角打ち)
  2.4. yatai (屋台)
  2.5. yakitori_izakaya
  2.6. oden_izakaya
  2.7. seafood_izakaya
  2.8. sake_izakaya
  2.9. dining_izakaya
  2.10. izakaya_chain

3. bar_pub
  3.1. bar
  3.2. pub
  3.3. cocktail_bar
  3.4. wine_bar
  3.5. whiskey_bar
  3.6. snack_bar
  3.7. girls_bar
  3.8. lounge
  3.9. hostess_bar
  3.10. standing_bar

4. dining_bar
  4.1. casual_dining_bar
  4.2. luxury_dining_bar
  4.3. fusion_dining_bar

5. cafe
  5.1. cafe_general
  5.2. coffee_specialty
  5.3. tea_cafe
  5.4. dessert_cafe
  5.5. themed_cafe
  5.6. book_cafe
  5.7. internet_cafe

6. bakery
  6.1. bakery
  6.2. bakery_cafe
  6.3. pastry_shop

7. dessert
  7.1. dessert_shop
  7.2. ice_cream_shop
  7.3. sweets_shop
  7.4. crepe_shop
  7.5. waffle_shop

8. fast_food
  8.1. fast_food_chain
  8.2. takeout_specialty
  8.3. quick_service

9. buffet
  9.1. buffet_restaurant
  9.2. hotel_buffet
  9.3. all_you_can_eat

10. street_food
  10.1. street_vendor
  10.2. food_stall
  10.3. night_market

11. food_truck
  11.1. mobile_food_truck
  11.2. pop_up_food

12. specialty
  12.1. ramen_shop
  12.2. sushi_shop
  12.3. bbq_restaurant
  12.4. hotpot_restaurant
  12.5. noodle_shop

13. theme_restaurant
  13.1. concept_restaurant
  13.2. character_cafe
  13.3. entertainment_dining

14. entertainment
  14.1. karaoke_dining
  14.2. live_music_bar
  14.3. club
`

export const store_category = {
  store: buildStoreCategories(STORE_CATEGORY_SOURCE),
}