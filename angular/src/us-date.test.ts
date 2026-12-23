import {expect,test} from 'vitest';
import {toISO,validDatePrefix} from './us-date';

test.each(['12/21/2026','02/29/2028','02/29/2000','01/01/2027'])('accepts %s and each typed prefix',value=>{
  for(let i=0;i<=value.length;i++) expect(validDatePrefix(value.slice(0,i))).toBe(true);
  expect(toISO(value)).toBe(value.slice(6)+'-'+value.slice(0,2)+'-'+value.slice(3,5));
});
test.each(['not a date','2026-12-21','12-21-2026','1/2/2026','04/31/2026','02/29/1900','02/29/2027','00/10/2027','12/00/2027','31/12/2027','12/12/0000','12/21/20260','12/21/2026 '])('rejects %s',value=>{
  expect(validDatePrefix(value)).toBe(false);
  expect(toISO(value)).toBe('');
});
test('partial dates cannot be committed',()=>expect(toISO('12/21/20')).toBe(''));
