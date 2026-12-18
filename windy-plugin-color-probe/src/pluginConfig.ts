import type { ExternalPluginConfig } from '@windy/interfaces';

const config: ExternalPluginConfig = {
    name: 'windy-plugin-color-probe',
    version: '1.0.0',
    icon: '🎨',
    title: 'Color Probe',
    description:
        'Shows the colour of the active layer under Windy\'s picker (value, RGB, HEX, HSL, ' +
        'scale stops) with coordinates, and works out the gradient between two points: ' +
        'value change per 100 km, colour difference, transect along the line, and the ' +
        'Windy-format colour stops between both values. Works with temperature, wind and ' +
        'any other layer.',
    author: 'Kauswai',
    repository: 'https://github.com/Kauswai/ColorProbe',
    desktopUI: 'rhpane',
    desktopWidth: 400,
    mobileUI: 'small',
    routerPath: '/color-probe',
    addToContextmenu: true,
    private: true,
};

export default config;
