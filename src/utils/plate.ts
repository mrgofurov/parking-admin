// Uzbek plate: region code + individual "A 123 BC", legal "123 ABC" or a
// special plate such as green "M 022836". Anything else (a foreign car the
// capture service accepted as read) is shown as plain text, without the
// Uzbek region box and flag.
const UZ_PLATE = /^\d{2}([A-Z]\d{3}[A-Z]{2}|\d{3}[A-Z]{3}|[A-Z]{1,2}\d{4,6})$/;

export const cleanPlate = (plate?: string | null): string =>
  (plate || '').toUpperCase().replace(/[\s\-_]/g, '');

export const isUzbekPlate = (plate?: string | null): boolean => UZ_PLATE.test(cleanPlate(plate));

/** Main part of an Uzbek plate, spaced as printed: "A123BC" -> "A 123 BC". */
export const formatUzbekRest = (rest: string): string => {
  if (/^[A-Z]\d{3}[A-Z]{2}$/.test(rest)) return `${rest[0]} ${rest.substring(1, 4)} ${rest.substring(4)}`;
  if (/^\d{3}[A-Z]{3}$/.test(rest)) return `${rest.substring(0, 3)} ${rest.substring(3)}`;
  return rest;
};
