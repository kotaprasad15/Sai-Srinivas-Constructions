/*
  Projects and site photos for the website.

  HOW TO ADD A PROJECT
  1. Make a folder for its photos, for example: photos/projects/autonagar-shed/
  2. Copy the entry below, give it its own `id` and fill in the real details.
  3. List its photos in `photos` (the first photo is the one shown in the list).

  Leave out any detail you don't have: the page skips it.
  Text in [square brackets] is a placeholder and is highlighted on the page.

  COMPLETED PROJECTS
  Set status: 'completed' and `year` (the year completed). Optional pictures for the
  before and after slider:
    before: { src: 'photos/projects/autonagar-shed/before.jpg', alt: 'The empty plot before work began' },
    after: { src: 'photos/projects/autonagar-shed/after.jpg', alt: 'The same view after handover' },

  ONGOING PROJECTS
  Set status: 'ongoing'. Optional: `stage` (1–7, the same stages as the animation at the top
  of the page) and `expected` (expected handover, e.g. 'March 2027').
  They are hidden when `showOngoing` is false.
*/
window.SITE = {
  showOngoing: true,

  projects: [
    {
      id: 'lime-plant',
      status: 'ongoing',
      name: '400 TPD Lime Plant',
      location: 'Gurrampalem, Visakhapatnam',
      client: 'White n White Minerals Pvt Ltd',
      services: ['Civil'],
      type: 'Industrial plant',
      capacity: '400 tonnes per day',
      summary: 'A lime plant under construction at Gurrampalem. The photos show the site from the footings and pedestals to the RCC frames, the kiln support and the steel standing on its foundations.',
      photos: [
        { src: 'photos/projects/lime-plant/kiln-tower.jpg', alt: 'Kiln tower, filter unit and concrete pedestals at the lime plant site' },
        { src: 'photos/projects/lime-plant/footings.jpg', alt: 'Footings and column steel in a pit cut into rock' },
        { src: 'photos/projects/lime-plant/pedestals.jpg', alt: 'Concrete pedestals with anchor bolts, ready for steel columns' },
        { src: 'photos/projects/lime-plant/rcc-frame.jpg', alt: 'Multi-level RCC frame beside the kiln support' },
        { src: 'photos/projects/lime-plant/kiln-support-from-above.jpg', alt: 'Kiln support seen from above before the kiln went on, with the steel access tower going up beside it' },
        { src: 'photos/projects/lime-plant/kiln-support.jpg', alt: 'Large concrete columns carrying the slab under the kiln' },
        { src: 'photos/projects/lime-plant/concrete-frame.jpg', alt: 'Concrete frame with new column steel rising in front' },
        { src: 'photos/projects/lime-plant/steel-columns.jpg', alt: 'Braced steel columns standing on their pedestals' },
        { src: 'photos/projects/lime-plant/access-tower.jpg', alt: 'Kiln with its steel access tower alongside' },
      ],
    },
  ],

  // Photos for the "Site photos" grid. Leave empty to show placeholders. Five photos fill the grid evenly.
  sitePhotos: [
    { src: 'photos/projects/lime-plant/pedestals.jpg', alt: 'Concrete pedestals with anchor bolts, ready for steel columns', project: '400 TPD Lime Plant' },
    { src: 'photos/projects/lime-plant/footings.jpg', alt: 'Footings and column steel in a pit cut into rock', project: '400 TPD Lime Plant' },
    { src: 'photos/projects/lime-plant/rcc-frame.jpg', alt: 'Multi-level RCC frame beside the kiln support', project: '400 TPD Lime Plant' },
    { src: 'photos/projects/lime-plant/kiln-support-from-above.jpg', alt: 'Kiln support seen from above before the kiln went on, with the steel access tower going up beside it', project: '400 TPD Lime Plant' },
    { src: 'photos/projects/lime-plant/steel-columns.jpg', alt: 'Braced steel columns standing on their pedestals', project: '400 TPD Lime Plant' },
  ],
};
