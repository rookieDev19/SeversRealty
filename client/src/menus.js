// Menu bars per role, in the order the decks show them (design §4). A list in place of a path is a drop-down.
const common = [['Home/Units', '/home-units'], ['News/Announcements', '/news'], ['Requests', '/requests'],
  ['Contact Us', '/contact'], ['About Us', '/about']];
const payments = ['Payments', [['Due', '/payments/due'], ['Records', '/payments/records']]];

export const MENUS = {
  it_admin: [['Applications', '/applications'], ['Home Owners', '/owners'], payments, ...common,
    ['Settings', [['System Settings', '/settings/system'], ['Users Account', '/settings/users'], ['My Account', '/account']]]],
  admin_manager: [['Applications', '/applications'], ['Home Owners', '/owners'], payments, ...common, ['My Account', '/account']],
  accounting: [['Applications', '/applications'], ['Home Owners', '/owners'], payments, ...common, ['My Account', '/account']],
  liaison: [['Applications', '/applications'], ['Homeowners', '/owners'], ['Land Title', '/land-title'], ['Home/Units', '/home-units'],
    ['News & Announcement', '/news'], ['Requests', '/requests'], ['Contact Us', '/contact'], ['About Us', '/about'], ['My Account', '/account']]
    .map(([l, to]) => [l.toUpperCase(), to]),
  client: [['My.Applications', '/my-applications'], ['My.Home', '/my-home'], ['My.Payment', '/my-payments'], ['Home/Units', '/home-units'],
    ['Requests', '/requests'], ['Contact Us', '/contact'], ['About Us', '/about'], ['My Account', '/account']],
};
