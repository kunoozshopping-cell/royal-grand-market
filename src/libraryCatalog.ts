export type LibraryItem = { name: string; slug: string }
export type LibraryGroup = { name: string; slug: string; items: LibraryItem[] }

function slugify(value: string) {
  return value
    .toLowerCase()
    .replace(/&/g, ' and ')
    .replace(/[^a-z0-9]+/g, '-')
    .replace(/^-|-$/g, '')
}

function group(name: string, items: string[]): LibraryGroup {
  const slug = slugify(name)
  return {
    name,
    slug,
    items: items.map((item) => ({ name: item, slug: `${slug}-${slugify(item)}` })),
  }
}

export const libraryGroups: LibraryGroup[] = [
  group('Social Media Design', ['Posts', 'Stories', 'Reel covers', 'Feed posts', 'Video thumbnails', 'Short clips', 'Pins', 'Professional posts', 'Short posts', 'Social ads']),
  group('Business & Marketing', ['Business cards', 'Letterheads', 'Flyers', 'Brochures', 'Posters', 'Banners', 'Certificates', 'Proposals', 'Presentations', 'Company profiles', 'Marketing materials']),
  group('Logo & Branding', ['Logos', 'Brand kits', 'Brand guidelines', 'Business logos', 'App logos', 'Product logos', 'Mascots', 'Icons', 'Brand mockups']),
  group('Print Design', ['Business cards', 'Flyers', 'Posters', 'Brochures', 'Menus', 'Invitations', 'Catalogs', 'Magazines', 'Books', 'Packaging', 'Stickers', 'Labels']),
  group('Fashion & Clothing', ['T-shirt designs', 'Hoodie designs', 'Pants', 'Jackets', 'Shoes', 'Caps', 'Bags', 'Dresses', 'Uniforms', 'Clothing patterns', 'Fashion collections']),
  group('Product Design', ['Product packaging', 'Product labels', 'Bottles', 'Boxes', 'Cosmetics', 'Electronics', 'Furniture', 'Watches', 'Jewelry', 'Accessories', 'Product mockups']),
  group('UI/UX & Digital Products', ['Website UI', 'Mobile app UI', 'Dashboard UI', 'Landing pages', 'SaaS UI', 'Shop UI', 'Wireframes', 'Prototypes', 'Design systems', 'App icons']),
  group('Technology & AI', ['AI product designs', 'AI images', 'AI art', 'AI characters', 'AI avatars', 'Futuristic designs', 'Robotics', 'Cyberpunk', '3D technology', 'Tech illustrations', 'AI marketing designs']),
  group('Photo & Image Editing', ['Background removal', 'Photo enhancement', 'Photo collage', 'Filters', 'Portraits', 'Product photography', 'Property photos', 'Image restoration', 'Photo effects']),
  group('Illustration & Art', ['Digital art', 'Vector art', 'Cartoon', 'Anime', 'Character design', '3D art', 'Abstract art', 'Minimal art', 'Line art', 'Watercolor', 'Pixel art', 'String art']),
  group('String Art', [
    'Photo to String Art',
    'Portrait String Art',
    'Family String Art',
    'Couple String Art',
    'Pet String Art',
    'Animal String Art',
    'Logo String Art',
    'Name String Art',
    'Text / Letter String Art',
    'Heart String Art',
    'Flower String Art',
    'Mandala String Art',
    'Geometric String Art',
    'Abstract String Art',
    'Landscape String Art',
    'Nature String Art',
    'Islamic / Arabic String Art',
    'Wedding String Art',
    'Kids String Art',
    'Wall Art',
    'Custom String Art',
    'Multi-Color String Art',
    'Black & White String Art',
    '3D String Art',
    'String Art for Laser/CNC',
    'Printable String Art Templates',
    'String Art PDF Patterns',
    'Nail/Pin Patterns',
    'Thread Pattern Generator',
  ]),
  group('Video Design', ['Long videos', 'Shorts', 'Reels', 'Short clips', 'Video ads', 'Intro and outro', 'Motion graphics', 'Video templates', 'Lower thirds', 'Transitions', 'Subtitles']),
  group('Presentation Design', ['Slide decks', 'Pitch decks', 'Business presentations', 'Startup pitch', 'Education slides', 'Sales presentation', 'Investor presentation', 'Portfolio presentation']),
  group('Education', ['Worksheets', 'Study notes', 'Certificates', 'Flashcards', 'School projects', 'Lesson plans', 'Educational posters', 'Infographics', 'E-books']),
  group('Events', ['Wedding invitations', 'Birthday invitations', 'Business events', 'Conferences', 'Party invitations', 'Event posters', 'Tickets', 'Event banners', 'Wedding cards']),
  group('Food & Restaurant', ['Restaurant menus', 'Food posters', 'Food packaging', 'Cafe menus', 'Recipe cards', 'Food social posts', 'Delivery ads']),
  group('Real Estate', ['Property posts', 'Property flyers', 'Property ads', 'Property brochures', 'Business cards', 'Property presentation', 'For sale and rent']),
  group('E-commerce', ['Product images', 'Marketplace listings', 'Shop pages', 'Product ads', 'Product catalogs', 'Product banners', 'Sale templates', 'Product mockups']),
  group('Advertising', ['Search ads', 'Social ads', 'Display ads', 'Banner ads', 'Video ads', 'Product ads', 'Promotional posters']),
  group('Infographics & Data', ['Infographics', 'Charts', 'Graphs', 'Timelines', 'Process diagrams', 'Statistics', 'Business reports', 'Data visualization']),
  group('Documents', ['Resumes', 'Cover letters', 'Invoices', 'Quotations', 'Contracts', 'Reports', 'Proposals', 'Forms', 'Checklists']),
  group('Personal Design', ['Invitations', 'Birthday cards', 'Greeting cards', 'Calendars', 'Planners', 'Journals', 'Wallpapers', 'Photo albums']),
  group('Architecture & Interior', ['House plans', 'Interior concepts', 'Furniture designs', 'Room designs', 'Kitchen designs', 'Office designs', '3D architecture', 'Floor plans']),
  group('Automotive', ['Car designs', 'Motorcycle designs', 'Car wraps', 'Vehicle branding', 'Automotive ads', 'Car posters', 'Concept vehicles']),
  group('Jewelry & Accessories', ['Rings', 'Watches', 'Necklaces', 'Bracelets', 'Earrings', 'Sunglasses', 'Bags', 'Luxury product designs']),
  group('3D & Industrial Design', ['3D models', 'Product prototypes', 'Industrial products', 'Furniture', 'Machines', 'Gadgets', 'Architecture', 'Concept designs']),
  group('Gaming', ['Game UI', 'Game characters', 'Game logos', 'Game posters', 'Game assets', 'Avatars', 'Gaming banners', 'Streaming designs']),
  group('Wallpaper & Digital Backgrounds', ['Mobile wallpapers', 'Desktop wallpapers', '4K wallpapers', 'Abstract backgrounds', 'AI backgrounds', 'Gaming wallpapers', 'Business backgrounds']),
  group('SVG / Vector / Assets', ['SVG', 'Icons', 'Vectors', 'Illustrations', 'Patterns', 'Brushes', 'Shapes', 'Fonts', 'UI kits', 'Design elements']),
  group('Mockups', ['T-shirt mockups', 'Phone mockups', 'Laptop mockups', 'Website mockups', 'Packaging mockups', 'Billboard mockups', 'Product mockups', 'Book mockups']),
  group('Template library', ['Free templates', 'Premium templates', 'Editable templates', 'Creator templates', 'Trending templates', 'New templates', 'Most downloaded', 'Most edited']),
]

export function libraryPiece(slug: string) {
  for (const entry of libraryGroups) {
    const item = entry.items.find((row) => row.slug === slug)
    if (item) return { ...item, group: entry.name }
  }
  return null
}

export function builderSlug() {
  if (window.location.pathname !== '/builder') return null
  return new URLSearchParams(window.location.search).get('category')
}
