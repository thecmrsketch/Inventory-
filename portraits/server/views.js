// The public JSON shape of a photo, shared by the API, SSE pushes and the admin.
const publicView = (eventSlug, p) => {
  const root = `/g/${eventSlug}/p/${p.id}/${p.version}`;
  return { id: p.id, version: p.version, width: p.width, height: p.height,
           thumb: `${root}/thumb.jpg`, full: `${root}/full.jpg` };
};

module.exports = { publicView };
