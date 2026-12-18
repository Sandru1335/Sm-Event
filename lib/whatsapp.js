// Link wa.me pentru un număr românesc scris oricum („0722 111 222”, „+40722…”, „0040…”).
export function waNumber(phone) {
  let d = String(phone || '').replace(/\D/g, '');
  if (d.startsWith('00')) d = d.slice(2);
  else if (d.startsWith('0')) d = `40${d.slice(1)}`;
  return d;
}

export function waLink(phone, text = '') {
  const n = waNumber(phone);
  return `https://wa.me/${n}${text ? `?text=${encodeURIComponent(text)}` : ''}`;
}
