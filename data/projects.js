/*
  Projects and site photos for the website.

  HOW TO ADD A PROJECT
  1. Make a folder for its photos, for example: photos/projects/ramnagar-house/
  2. Copy one of the entries below, fill in the real details and remove `placeholder: true`.
  3. List its photos in `photos` (the first photo is the one shown in the list).
  4. Delete the sample entries once real projects are in.

  Text in [square brackets] is a placeholder and is highlighted on the page.

  ONGOING PROJECTS
  They stay hidden until `showOngoing` is set to true. For an ongoing project set
  status: 'ongoing', `stage` (1–7, the same stages as the animation at the top of the page)
  and `expected` (expected handover, e.g. 'March 2027').
*/
window.SITE = {
  showOngoing: false,

  projects: [
    {
      id: 'sample-1',
      placeholder: true,
      status: 'completed',
      name: '[Project name]',
      location: '[Area], Visakhapatnam',
      services: ['Civil'], // any of: 'Civil', 'Electrical', 'Mechanical'
      type: '[Type of building or work]',
      year: '[Year completed]',
      size: '[Floors or built-up area]',
      summary: '[Two or three lines about the project: what was built, for whom, and anything special about it.]',
      photos: [
        // { src: 'photos/projects/sample-1/front.jpg', alt: 'Front of the finished building' },
      ],
      before: null, // optional: { src: 'photos/projects/sample-1/before.jpg', alt: 'The empty plot before work began' }
      after: null, // optional: { src: 'photos/projects/sample-1/after.jpg', alt: 'The same view after handover' }
    },
    {
      id: 'sample-2',
      placeholder: true,
      status: 'completed',
      name: '[Project name]',
      location: '[Area], Visakhapatnam',
      services: ['Civil', 'Electrical'],
      type: '[Type of building or work]',
      year: '[Year completed]',
      size: '[Floors or built-up area]',
      summary: '[Two or three lines about the project.]',
      photos: [],
      before: null,
      after: null,
    },
    {
      id: 'sample-3',
      placeholder: true,
      status: 'completed',
      name: '[Project name]',
      location: '[Area], Visakhapatnam',
      services: ['Mechanical'],
      type: '[Type of work]',
      year: '[Year completed]',
      size: '[Scope of work]',
      summary: '[Two or three lines about the project.]',
      photos: [],
      before: null,
      after: null,
    },
    {
      id: 'sample-ongoing',
      placeholder: true,
      status: 'ongoing', // hidden while showOngoing is false
      name: '[Ongoing project name]',
      location: '[Area], Visakhapatnam',
      services: ['Civil'],
      type: '[Type of building]',
      stage: 5, // 1–7: Floor plan, Line drawing, Site layout, Foundation, Pillars, Slabs, Finished
      expected: '[Expected handover]',
      size: '[Floors or built-up area]',
      summary: '[What is being built and what has been done so far.]',
      photos: [],
    },
  ],

  // Photos for the "Site photos" grid. Leave empty to show placeholders.
  // { src: 'photos/site/slab-casting.jpg', alt: 'Slab casting on the first floor', project: 'Project name' }
  sitePhotos: [],
};
