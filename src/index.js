export default {
  async fetch(request, env) {

    const url = new URL(request.url);


    /* =========================
       DANCERS API
    ========================= */

    if (url.pathname === "/api/dancers") {

      try {

        /* DANCER LIST */

        if (request.method === "GET") {

          const { results } =
            await env.DB
              .prepare(
                "SELECT * FROM dancers ORDER BY id DESC"
              )
              .all();

          return Response.json(results);

        }


        /* DANCER REGISTER */

        if (request.method === "POST") {

          const data = await request.json();

          const stageName = String(data.stage_name || "").trim();

          if (!stageName) {

            return Response.json({
              success: false,
              error: "활동명을 입력해주세요."
            }, {
              status: 400
            });

          }


          /* SLUG GENERATION */

          let baseSlug = stageName
            .toLowerCase()
            .normalize("NFKC")
            .replace(/\s+/g, "-")
            .replace(/[^\p{L}\p{N}-]/gu, "")
            .replace(/-+/g, "-")
            .replace(/^-|-$/g, "");

          if (!baseSlug) {
            baseSlug = "dancer";
          }


          /* SAME NAME CHECK */

          const { results: sameNameDancers } =
            await env.DB
              .prepare(`
                SELECT id
                FROM dancers
                WHERE LOWER(TRIM(stage_name)) = LOWER(TRIM(?))
              `)
              .bind(stageName)
              .all();


          let suffix = sameNameDancers.length + 1;

          let slug = sameNameDancers.length === 0
            ? baseSlug
            : `${baseSlug}-${suffix}`;


          /* SLUG DUPLICATE CHECK */

          while (true) {

            const existingSlug =
              await env.DB
                .prepare(`
                  SELECT id
                  FROM dancers
                  WHERE slug = ?
                  LIMIT 1
                `)
                .bind(slug)
                .first();

            if (!existingSlug) break;

            slug = `${baseSlug}-${++suffix}`;

          }


          /* DATABASE INSERT */

          const result =
            await env.DB
              .prepare(`
                INSERT INTO dancers
                (
                  name,
                  stage_name,
                  slug,
                  age,
                  available_region,
                  residence,
                  main_genre,
                  sub_genre,
                  sns,
                  career,
                  introduction,
                  profile_image,
                  reference_video
                )
                VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
              `)
              .bind(
                data.name,
                stageName,
                slug,
                data.age || null,
                data.available_region,
                data.residence,
                data.main_genre,
                data.sub_genre,
                data.sns,
                data.career,
                data.introduction,
                data.profile_image,
                data.reference_video
              )
              .run();


          return Response.json({

            success: true,

            id: result.meta.last_row_id,

            slug: slug

          });

        }


        return new Response("Method Not Allowed", {
          status: 405
        });


      } catch (error) {

        return Response.json({

          success: false,

          error: error.message

        }, {
          status: 500
        });

      }

    }


    /* =========================
       DANCER DETAIL API
    ========================= */

    const dancerMatch =
      url.pathname.match(/^\/api\/dancers\/([^/]+)$/);


    if (dancerMatch) {

      try {

        if (request.method !== "GET") {

          return new Response("Method Not Allowed", {
            status: 405
          });

        }


        const identifier =
          decodeURIComponent(dancerMatch[1]);

        let dancer;


        /* 기존 숫자 ID 조회 */

        if (/^\d+$/.test(identifier)) {

          dancer =
            await env.DB
              .prepare(`
                SELECT *
                FROM dancers
                WHERE id = ?
              `)
              .bind(Number(identifier))
              .first();

        }


        /* 활동명 SLUG 조회 */

        else {

          dancer =
            await env.DB
              .prepare(`
                SELECT *
                FROM dancers
                WHERE slug = ?
              `)
              .bind(identifier)
              .first();

        }


        if (!dancer) {

          return Response.json({

            success: false,

            error: "댄서 프로필을 찾을 수 없습니다."

          }, {
            status: 404
          });

        }


        return Response.json(dancer);


      } catch (error) {

        return Response.json({

          success: false,

          error: error.message

        }, {
          status: 500
        });

      }

    }


    /* =========================
       PROJECTS API
    ========================= */

    if (url.pathname === "/api/projects") {

      try {

        /* PROJECT LIST */

        if (request.method === "GET") {

          const { results } =
            await env.DB
              .prepare(`
                SELECT *
                FROM projects
                ORDER BY id DESC
              `)
              .all();

          return Response.json(results);

        }


        /* PROJECT REGISTER */

        if (request.method === "POST") {

          const data = await request.json();

          const requiredFields = [
            "title",
            "category",
            "description",
            "detail",
            "target",
            "region",
            "deadline"
          ];


          for (const field of requiredFields) {

            if (
              typeof data[field] !== "string" ||
              !data[field].trim()
            ) {

              return Response.json({

                success: false,

                error: `${field} 항목을 입력해주세요.`

              }, {
                status: 400
              });

            }

          }


          /* RECRUIT COUNT */

          const recruitCount =
            data.recruit_count
              ? Number(data.recruit_count)
              : null;


          if (
            recruitCount !== null &&
            (!Number.isInteger(recruitCount) || recruitCount < 1)
          ) {

            return Response.json({

              success: false,

              error: "모집 인원을 올바르게 입력해주세요."

            }, {
              status: 400
            });

          }


          /* DATE VALIDATION */

          const datePattern = /^\d{4}-\d{2}-\d{2}$/;

          if (!datePattern.test(data.deadline)) {

            return Response.json({

              success: false,

              error: "모집 마감일을 확인해주세요."

            }, {
              status: 400
            });

          }


          /* DATABASE INSERT */

          const result =
            await env.DB
              .prepare(`
                INSERT INTO projects
                (
                  title,
                  category,
                  description,
                  detail,
                  recruit_count,
                  target,
                  region,
                  deadline,
                  project_date,
                  contact,
                  reference_url
                )

                VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
              `)
              .bind(

                data.title.trim(),

                data.category.trim(),

                data.description.trim(),

                data.detail.trim(),

                recruitCount,

                data.target.trim(),

                data.region.trim(),

                data.deadline,

                data.project_date || null,

                data.contact || null,

                data.reference_url || null

              )
              .run();


          return Response.json({

            success: true,

            id: result.meta.last_row_id,

            message: "프로젝트가 등록되었습니다."

          }, {
            status: 201
          });

        }


        return new Response("Method Not Allowed", {
          status: 405
        });


      } catch (error) {

        return Response.json({

          success: false,

          error: error.message

        }, {
          status: 500
        });

      }

    }


    /* =========================
       PROJECT DETAIL API
    ========================= */

    const projectMatch =
      url.pathname.match(/^\/api\/projects\/(\d+)$/);


    if (projectMatch) {

      try {

        if (request.method !== "GET") {

          return new Response("Method Not Allowed", {
            status: 405
          });

        }


        const projectId = Number(projectMatch[1]);


        const project =
          await env.DB
            .prepare(`
              SELECT *
              FROM projects
              WHERE id = ?
            `)
            .bind(projectId)
            .first();


        if (!project) {

          return Response.json({

            success: false,

            error: "프로젝트를 찾을 수 없습니다."

          }, {
            status: 404
          });

        }


        return Response.json(project);


      } catch (error) {

        return Response.json({

          success: false,

          error: error.message

        }, {
          status: 500
        });

      }

    }


    /* =========================
       WEBSITE
    ========================= */

    return env.ASSETS.fetch(request);

  }
};
