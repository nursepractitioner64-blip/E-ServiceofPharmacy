'use strict';

const repository = require('./sticker.repository');

exports.getMovement = async (branchId) => repository.getMovement(branchId);
