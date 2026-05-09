import { buildDrinkCategories } from '.'

export const DRINK_CATEGORY_SOURCE = `
  1. alcoholic
    1.1. fermented
      1.1.1. beer
        1.1.1.1. lager
        1.1.1.2. pilsner
        1.1.1.3. ale
        1.1.1.4. pale_ale
        1.1.1.5. ipa
        1.1.1.6. stout
        1.1.1.7. porter
        1.1.1.8. wheat_beer
        1.1.1.9. belgian_ale
        1.1.1.10. sour_beer

      1.1.2. wine
        1.1.2.1. red_wine
        1.1.2.2. white_wine
        1.1.2.3. rose
        1.1.2.4. sparkling_wine
        1.1.2.5. champagne
        1.1.2.6. dessert_wine
        1.1.2.7. fortified_wine

      1.1.3. rice_wine
        1.1.3.1. sake (nihonshu)
        1.1.3.2. makgeolli
        1.1.3.3. huangjiu
        1.1.3.4. doburoku

      1.1.4. fruit_fermented
        1.1.4.1. cider
        1.1.4.2. perry
        1.1.4.3. fruit_wine

    1.2. distilled
      1.2.1. whiskey
        1.2.1.1. scotch
        1.2.1.2. bourbon
        1.2.1.3. rye
        1.2.1.4. irish_whiskey
        1.2.1.5. japanese_whisky

      1.2.2. vodka
        1.2.2.1. neutral_vodka
        1.2.2.2. flavored_vodka

      1.2.3. gin
        1.2.3.1. london_dry
        1.2.3.2. old_tom
        1.2.3.3. navy_strength

      1.2.4. rum
        1.2.4.1. white_rum
        1.2.4.2. dark_rum
        1.2.4.3. spiced_rum
        1.2.4.4. overproof_rum

      1.2.5. tequila
        1.2.5.1. blanco
        1.2.5.2. reposado
        1.2.5.3. anejo

      1.2.6. mezcal
        1.2.6.1. joven
        1.2.6.2. reposado
        1.2.6.3. anejo

      1.2.7. brandy
        1.2.7.1. cognac
        1.2.7.2. armagnac
        1.2.7.3. fruit_brandy

      1.2.8. asian_spirits
        1.2.8.1. soju
        1.2.8.2. shochu
        1.2.8.3. baijiu

    1.3. liqueur
      1.3.1. fruit_liqueur
        1.3.1.1. umeshu
        1.3.1.2. limoncello
        1.3.1.3. cassis

      1.3.2. herbal_liqueur
        1.3.2.1. chartreuse
        1.3.2.2. jagermeister
        1.3.2.3. amaro

      1.3.3. cream_liqueur
        1.3.3.1. baileys
        1.3.3.2. irish_cream

      1.3.4. nut_liqueur
        1.3.4.1. amaretto
        1.3.4.2. frangelico

      1.3.5. coffee_liqueur
        1.3.5.1. kahlua
        1.3.5.2. tia_maria

    1.4. cocktails
      1.4.1. highball
        1.4.1.1. whiskey_highball
        1.4.1.2. gin_highball

      1.4.2. sour
        1.4.2.1. whiskey_sour
        1.4.2.2. amaretto_sour

      1.4.3. classic
        1.4.3.1. martini
        1.4.3.2. manhattan
        1.4.3.3. negroni

      1.4.4. tropical
        1.4.4.1. mojito
        1.4.4.2. daiquiri
        1.4.4.3. pina_colada

      1.4.5. agave_based
        1.4.5.1. margarita
        1.4.5.2. paloma
    
    1.9. etc


2. non_alcoholic
    2.1. water
      2.1.1. still_water
      2.1.2. sparkling_water
      2.1.3. mineral_water
      2.1.4. flavored_water

    2.2. coffee
      2.2.1. espresso
      2.2.2. americano
      2.2.3. latte
      2.2.4. cappuccino
      2.2.5. flat_white
      2.2.6. mocha
      2.2.7. macchiato
      2.2.8. iced_coffee
      2.2.9. cold_brew

    2.3. tea
      2.3.1. green_tea
      2.3.2. black_tea
      2.3.3. oolong_tea
      2.3.4. white_tea
      2.3.5. pu_erh
      2.3.6. matcha
      2.3.7. herbal_tea
      2.3.8. fruit_tea

    2.4. juice
      2.4.1. orange_juice
      2.4.2. apple_juice
      2.4.3. grape_juice
      2.4.4. tomato_juice
      2.4.5. pineapple_juice
      2.4.6. mango_juice
      2.4.7. mixed_juice
      2.4.8. fresh_juice

    2.5. soda
      2.5.1. cola
      2.5.2. lemon_soda
      2.5.3. orange_soda
      2.5.4. tonic_water
      2.5.5. ginger_ale
      2.5.6. root_beer
      2.5.7. cream_soda

    2.6. milk_based
      2.6.1. milk
      2.6.2. chocolate_milk
      2.6.3. strawberry_milk
      2.6.4. banana_milk
      2.6.5. milkshake
      2.6.6. smoothie

    2.7. plant_based_milk
      2.7.1. soy_milk
      2.7.2. almond_milk
      2.7.3. oat_milk
      2.7.4. coconut_milk

    2.8. traditional
      2.8.1. amazake
      2.8.2. sikhye
      2.8.3. barley_tea
      2.8.4. corn_tea
      2.8.5. roasted_rice_tea

    2.9. energy_and_sports
      2.9.1. energy_drink
      2.9.2. sports_drink
      2.9.3. electrolyte_drink

    2.10. non_alcoholic_cocktails
      2.10.1. virgin_mojito
      2.10.2. virgin_colada
      2.10.3. fruit_mocktail
`

export const drink_category = {
  drink: buildDrinkCategories(DRINK_CATEGORY_SOURCE),
}
