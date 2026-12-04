// Menu bars per role, in the order the decks show them (design §4).
const common = [['Home/Units', '/home-units'], ['News/Announcements', '/news'], ['Requests', '/requests'],
  ['Contact Us', '/contact'], ['About Us', '/about']];

export const MENUS = {
  it_admin: [['Applications', '/applications'], ['Home Owners', '/owners'], ['Payments', '/payments'], ...common, ['Settings', '/settings']],
  admin_manager: [['Applications', '/applications'], ['Home Owners', '/owners'], ['Payments', '/payments'], ...common, ['My Account', '/account']],
  accounting: [['Applications', '/applications'], ['Home Owners', '/owners'], ['Payments', '/payments'], ...common, ['My Account', '/account']],
  liaison: [['Applications', '/applications'], ['Homeowners', '/owners'], ['Land Title', '/land-title'], ['Home/Units', '/home-units'],
    ['News & Announcement', '/news'], ['Requests', '/requests'], ['Contact Us', '/contact'], ['About Us', '/about'], ['My Account', '/account']],
  client: [['My Applications', '/my-applications'], ['My Home', '/my-home'], ['My Payment', '/my-payments'], ['Home/Units', '/home-units'],
    ['Requests', '/requests'], ['Contact Us', '/contact'], ['About Us', '/about'], ['My Account', '/account']],
};
