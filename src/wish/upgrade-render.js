// Install the boat and rod upgrades in the existing render loop.
TW.register = (name, renderer) => {
  if (name === 'boatLook') TW.upgradeVisual = {
    init: renderer.init, update: renderer.update, draw: renderer.render
  };
};
