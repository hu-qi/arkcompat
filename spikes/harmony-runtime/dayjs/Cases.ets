import dayjs from 'dayjs'

export function observe(): string[] {
  const invalid = dayjs('not-a-date')
  let invalidIso = 'no-error'
  try {
    invalid.toISOString()
  } catch (error) {
    invalidIso = error instanceof RangeError ? 'RangeError' : 'other-error'
  }
  const january = dayjs('2024-01-31')
  const pattern = 'YYYY-MM-DD'
  return [
    'invalid=' + invalid.isValid().toString(),
    'invalid-iso=' + invalidIso,
    'overflow=' + dayjs('2023-02-29').format(pattern),
    'leap=' + january.add(1, 'month').format(pattern),
    'common=' + dayjs('2023-01-31').add(1, 'month').format(pattern),
    'original=' + january.format(pattern),
    'year=' + dayjs('2024-12-31').add(1, 'day').format(pattern),
    'offset=' + dayjs('2024-01-01T00:30:00+02:30').toISOString(),
    'epoch=' + dayjs('1970-01-01T00:00:00Z').valueOf().toString()
  ]
}
