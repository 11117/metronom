// A számok a hangsúlycsoportok. x/8 ütemben a BPM a nyolcadokat számolja.
export const METERS = {
  '2/4': [2], '3/4': [3], '4/4': [4], '5/4': [3, 2],
  '6/8': [3, 3], '7/8': [2, 2, 3], '9/8': [3, 3, 3], '12/8': [3, 3, 3, 3],
};
export const beatsPerBar = (meter) => METERS[meter].reduce((a, b) => a + b, 0);

export function beatAt(index, meter) {
  const length = beatsPerBar(meter);
  const beat = index % length;
  let start = 0, level = 0;
  for (const group of METERS[meter]) {
    if (beat === start) level = start === 0 ? 2 : 1;
    start += group;
  }
  return { bar: Math.floor(index / length), beat, level };
}
