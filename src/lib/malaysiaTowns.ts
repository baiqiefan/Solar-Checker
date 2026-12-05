import type { CalculatorFormValues } from './calculatorForm'

export interface Town {
  id: number
  name: string
  state: string
  latitude: number
  longitude: number
}

function town(id: number, name: string, state: string, latitude: number, longitude: number): Town {
  return { id, name, state, latitude, longitude }
}

// GeoNames MY.txt (WGS84 populated places), rounded to three decimal degrees.
// Each ID resolves at https://www.geonames.org/{id}/. Attribution and licence in README.
export const towns: Town[] = [
  town(1735161, 'Kuala Lumpur', 'Kuala Lumpur', 3.141, 101.687),
  town(1735158, 'Petaling Jaya', 'Selangor', 3.107, 101.607),
  town(8504423, 'Subang Jaya', 'Selangor', 3.044, 101.581),
  town(1732903, 'Shah Alam', 'Selangor', 3.085, 101.533),
  town(1732905, 'Klang', 'Selangor', 3.037, 101.443),
  town(1749822, 'Puchong', 'Selangor', 3, 101.617),
  town(6930887, 'Cyberjaya', 'Selangor', 2.923, 101.657),
  town(6697380, 'Putrajaya', 'Putrajaya', 2.935, 101.691),
  town(1732663, 'Raub', 'Pahang', 3.79, 101.857),
  town(1732667, 'Bentong', 'Pahang', 3.532, 101.904),
  town(1735227, 'Kuantan', 'Pahang', 3.808, 103.326),
  town(1735022, 'Temerloh', 'Pahang', 3.451, 102.418),
  town(1732752, 'Johor Bahru', 'Johor', 1.466, 103.758),
  town(1732687, 'Batu Pahat', 'Johor', 1.855, 102.933),
  town(1732869, 'Muar', 'Johor', 2.044, 102.569),
  town(1732811, 'Kluang', 'Johor', 2.03, 103.317),
  town(1734634, 'Ipoh', 'Perak', 4.584, 101.083),
  town(1734586, 'Taiping', 'Perak', 4.85, 100.733),
  town(1735106, 'George Town', 'Penang', 5.411, 100.335),
  town(1735076, 'Butterworth', 'Penang', 5.399, 100.364),
  town(1734810, 'Seremban', 'Negeri Sembilan', 2.73, 101.938),
  town(1734759, 'Melaka', 'Melaka', 2.196, 102.24),
  town(1736309, 'Alor Setar', 'Kedah', 6.121, 100.36),
  town(1735498, 'Sungai Petani', 'Kedah', 5.647, 100.488),
  town(1736376, 'Kota Bharu', 'Kelantan', 6.124, 102.243),
  town(1734705, 'Kuala Terengganu', 'Terengganu', 5.33, 103.141),
  town(1736278, 'Kangar', 'Perlis', 6.441, 100.199),
  town(1733432, 'Kota Kinabalu', 'Sabah', 5.975, 116.072),
  town(1735634, 'Kuching', 'Sarawak', 1.55, 110.333),
  town(1733782, 'Labuan', 'Labuan', 5.28, 115.248),
]

export function searchTowns(query: string, t: (key: string) => string) {
  const terms = query.trim().toLocaleLowerCase().split(/\s+/)
  return towns.filter(place => {
    const aliases = place.state === 'Penang' ? 'Pulau Pinang' : place.state === 'Melaka' ? 'Malacca' : ''
    const text = [place.name, place.state, t(place.name), t(place.state), aliases].join(' ').toLocaleLowerCase()
    return terms.every(term => text.includes(term))
  })
}

export function townCoordinates(place: Town) {
  return { location: place.state, latitude: String(place.latitude), longitude: String(place.longitude) }
}

export function matchedTown(values: Pick<CalculatorFormValues, 'location' | 'latitude' | 'longitude'>) {
  return towns.find(place => place.state === values.location && place.latitude === Number(values.latitude)
    && place.longitude === Number(values.longitude))
}
