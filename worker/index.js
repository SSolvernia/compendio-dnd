// Worker entry: every HTTP request goes to Vinext.
import vinext from "vinext/server/fetch-handler";

const worker = {
  fetch(request, env, ctx) {
    return vinext.fetch(request, env, ctx);
  },
};

export default worker;
